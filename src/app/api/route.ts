import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { database, demo, Problem, supabase, type DB } from "@/services/db";
import { read } from "@/services/read";
import { write } from "@/services/write";
import { stage, throttle } from "@/services/storage";
import { query, action, limits, filePath } from "@/lib/validation";
async function identity(req: NextRequest, db: DB, required: boolean) {
  if (demo) {
    const cookie = req.cookies.get("demo-session")?.value;
    if (
      cookie &&
      z.uuid().safeParse(cookie).success &&
      (
        await db.transaction((q) =>
          q("select id from auth.users where id=$1", [cookie]),
        )
      ).length
    )
      return cookie;
    if (!required) return null;
    const id = randomUUID();
    await db.transaction((q) => q("insert into auth.users values($1)", [id]));
    return id;
  }
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!required && !token) return null;
  if (!token)
    throw new Problem(
      "Anonymous session required. Check your Supabase configuration.",
      401,
    );
  const { data, error } = await supabase().auth.getUser(token);
  if (error || !data.user?.is_anonymous)
    throw new Problem("Invalid anonymous session.", 401);
  return data.user.id;
}
export async function POST(req: NextRequest) {
  try {
    if (
      req.headers.get("x-git404") !== "1" ||
      req.headers.get("sec-fetch-site") === "cross-site"
    )
      throw new Problem("Invalid request.", 403);
    const upload = req.nextUrl.searchParams.has("upload");
    const max = upload ? limits.file : 192 * 1024;
    if (Number(req.headers.get("content-length")) > max)
      throw new Problem("Payload too large.", 413);
    const stream = req.body?.getReader();
    const chunks: Uint8Array[] = [];
    let length = 0;
    if (stream)
      while (true) {
        const { done, value } = await stream.read();
        if (done) break;
        length += value.length;
        if (length > max) {
          await stream.cancel();
          throw new Problem("Payload too large.", 413);
        }
        chunks.push(value);
      }
    const data = Buffer.concat(chunks, length);
    const db = await database();
    const body = upload ? null : JSON.parse(new TextDecoder().decode(data));
    const reading =
      !upload && ["detail", "feed", "file", "random"].includes(body?.op);
    const ip = process.env.VERCEL
      ? req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown"
      : "local";
    const group = upload ? "upload" : reading ? "read" : "write";
    await throttle(db, ip + group, upload ? 500 : reading ? 1200 : 80);
    const actor = await identity(req, db, !reading);
    let value;
    if (upload)
      value = await stage(
        db,
        actor!,
        filePath.parse(decodeURIComponent(req.headers.get("x-path") || "")),
        data,
      );
    else if (reading) value = await read(db, actor, query.parse(body));
    else {
      const x = action.parse(body);
      if (x.op === "recover") {
        await throttle(db, "recover-ip" + ip, 10, 900);
        await throttle(db, "recover-repo" + x.id, 8, 900);
      }
      await throttle(db, "writes" + actor, 40);
      if (["discussion", "reply", "report", "create", "fork"].includes(x.op))
        await throttle(db, "posts" + actor, 12);
      value = await write(db, actor!, x);
    }
    const res = Buffer.isBuffer(value)
      ? new NextResponse(new Uint8Array(value), {
          headers: {
            "Content-Type": "application/octet-stream",
            "Content-Disposition": "attachment",
          },
        })
      : NextResponse.json(value);
    res.headers.set("Cache-Control", "private, no-store");
    if (demo && actor)
      res.cookies.set("demo-session", actor, {
        httpOnly: true,
        sameSite: "strict",
        maxAge: 31536000,
        path: "/",
      });
    return res;
  } catch (e) {
    const problem =
      e instanceof Problem
        ? e
        : e instanceof z.ZodError
          ? new Problem(e.issues[0].message)
          : e instanceof SyntaxError || e instanceof URIError
            ? new Problem("Invalid input.")
            : new Problem(
                "Request failed. Check the database connection and migrations.",
                500,
              );
    if (problem.status === 500 && demo)
      console.error(
        "Database request failed",
        e instanceof Error ? e.name : "unknown",
      );
    return NextResponse.json(
      { error: problem.message },
      { status: problem.status },
    );
  }
}
