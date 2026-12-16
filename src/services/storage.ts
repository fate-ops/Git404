import { createHash } from "node:crypto";
import { Problem, supabase, type DB, type Sql } from "./db";
import { validateBytes } from "../lib/validation";
export const digest = (data: string | Uint8Array) =>
  createHash("sha256").update(data).digest("hex");
export async function stage(
  db: DB,
  actor: string,
  path: string,
  data: Uint8Array,
) {
  try {
    validateBytes(path, data);
  } catch (e) {
    throw new Problem(e instanceof Error ? e.message : "Invalid file.");
  }
  const hash = digest(data);
  await db.transaction(async (sql) => {
    const added = await sql(
      "insert into objects(hash,bytes) values ($1,$2) on conflict do nothing returning hash",
      [hash, data.length],
    );
    if (added.length) {
      if (db.local)
        await sql("insert into local_bytes values ($1,$2)", [
          hash,
          Buffer.from(data).toString("base64"),
        ]);
      else {
        const { error } = await supabase()
          .storage.from("git404")
          .upload(hash, data, {
            contentType: "application/octet-stream",
            upsert: true,
          });
        if (error)
          throw new Problem("Storage upload failed. Retry the file.", 502);
      }
    }
    await sql(
      "insert into staging(actor,hash,path) values ($1,$2,$3) on conflict(actor,hash,path) do update set expires=now()+interval '2 hours'",
      [actor, hash, path],
    );
  });
  return { hash };
}
export async function contents(sql: Sql, local: boolean, hash: string) {
  if (local)
    return Buffer.from(
      (await sql("select content from local_bytes where hash=$1", [hash]))[0]
        .content,
      "base64",
    );
  const { data, error } = await supabase()
    .storage.from("git404")
    .download(hash);
  if (error) throw new Problem("Unable to read this file.", 502);
  return Buffer.from(await data.arrayBuffer());
}
export async function throttle(db: DB, key: string, max: number, seconds = 60) {
  const [v] = await db.transaction((sql) =>
    sql<{ hits: number }>(
      `insert into limits as l values($1,1,now()+$2::int*interval '1 second')
 on conflict(bucket) do update set hits=case when l.expires<now() then 1 else l.hits+1 end,
 expires=case when l.expires<now() then excluded.expires else l.expires end returning hits`,
      [digest(key), seconds],
    ),
  );
  if (v.hits > max)
    throw new Problem("Too many requests. Please try again later.", 429);
}
