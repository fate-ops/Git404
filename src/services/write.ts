import { randomBytes, timingSafeEqual } from "node:crypto";
import { type DB, type Sql, Problem } from "./db";
import { digest } from "./storage";
import { lineage } from "./read";
import { limits, type Action } from "../lib/validation";
import type { Result } from "../lib/types";
const conflict = () =>
  new Problem("Branch changed. Reload before trying again.", 409);
async function rotate(sql: Sql, id: number) {
  const key = randomBytes(32).toString("hex");
  await sql(
    "insert into recovery_keys(repo,digest) values ($1,$2) on conflict(repo) do update set digest=excluded.digest,updated=now()",
    [id, digest(key)],
  );
  return key;
}
// Bind pre-serialized JSON as text so Postgres.js cannot encode it a second
// time when inferring the parameter type. PostgreSQL parses it once.
async function tags(sql: Sql, id: number, values: string[]) {
  await sql("delete from repository_tags where repo=$1", [id]);
  await sql(
    "insert into repository_tags select $1,jsonb_array_elements_text($2::text::jsonb)",
    [id, JSON.stringify(values)],
  );
}
async function snapshot(
  sql: Sql,
  actor: string,
  x: Extract<Action, { op: "create" | "commit" | "restore" }>,
) {
  const parent = x.op === "create" ? null : x.head;
  const [commit] = await sql(
    "insert into commits(parent,message,details,author) values($1,$2,$3,$4) returning id",
    [parent, x.message, x.details, x.author],
  );
  if (x.op === "restore") {
    const ok = await sql(lineage + "select id from history where id=$2", [
      parent,
      x.snapshot,
    ]);
    if (!ok.length) throw new Problem("Version unavailable.");
    await sql(
      `insert into files select $1,f.path,f.hash,case when f.hash=p.hash then p.changed else $1::uuid end from files f left join files p on p.snapshot=$2 and f.path=p.path where f.snapshot=$3`,
      [commit.id, parent, x.snapshot],
    );
  } else {
    const inserted = await sql(
      `insert into files select $1,f.path,f.hash,coalesce(p.changed,$1::uuid)
 from jsonb_to_recordset($2::text::jsonb) f(path text,hash text)
 left join files p on p.snapshot=$3 and p.path=f.path and p.hash=f.hash
 where p.path is not null or exists(select from staging s where s.actor=$4 and s.hash=f.hash and s.path=f.path and expires>now()) returning path`,
      [commit.id, JSON.stringify(x.files), parent, actor],
    );
    if (inserted.length !== x.files.length)
      throw new Problem("Upload missing or expired. Upload the files again.");
  }
  const [size] = await sql<{ bytes: number }>(
    "select coalesce(sum(bytes),0)::float bytes from files join objects using(hash) where snapshot=$1",
    [commit.id],
  );
  if (size.bytes > limits.total) throw new Problem("Repository exceeds 20 MB.");
  return commit.id;
}
export async function write(db: DB, actor: string, x: Action): Promise<Result> {
  return db.transaction(async (sql) => {
    let id = x.op === "create" ? 0 : x.id;
    if (x.op === "create") {
      const [repo] = await sql<{ id: number }>(
        "insert into repositories(owner_id,name,author,description,language,license) values($1,$2,$3,$4,$5,$6) returning id",
        [actor, x.name, x.author, x.description, x.language, x.license],
      );
      id = repo.id;
      await tags(sql, id, x.tags);
      await sql("insert into branches(repo,name,head) values($1,'main',$2)", [
        id,
        await snapshot(sql, actor, x),
      ]);
      return { id, key: await rotate(sql, id) };
    }
    const [repo] = await sql(
      "select owner_id,name from repositories where id=$1 and not hidden for update",
      [id],
    );
    if (!repo) throw new Problem("Repository unavailable.", 404);
    if (x.op === "star") {
      await sql(
        x.value
          ? "insert into stars(repo,actor) values($1,$2) on conflict do nothing"
          : "delete from stars where repo=$1 and actor=$2",
        [id, actor],
      );
      return { id };
    }
    if (x.op === "discussion" || x.op === "reply") {
      const [thread] =
        x.op === "discussion"
          ? await sql<{ id: number }>(
              "insert into discussions(repo,title) values($1,$2) returning id",
              [id, x.title],
            )
          : await sql<{ id: number }>(
              "update discussions set updated=now() where repo=$1 and id=$2 and not hidden returning id",
              [id, x.thread],
            );
      if (!thread) throw new Problem("Discussion unavailable.");
      await sql(
        "insert into comments(thread,actor,body,author) values($1,$2,$3,$4)",
        [thread.id, actor, x.body, x.author],
      );
      return { id, thread: thread.id };
    }
    if (x.op === "removeComment") {
      const deleted = await sql(
        "delete from comments where id=$1 and actor=$2 and thread in (select id from discussions where repo=$3) returning id",
        [x.comment, actor, id],
      );
      if (!deleted.length)
        throw new Problem("Cannot delete this comment.", 403);
      return { id };
    }
    if (x.op === "report") {
      const ok =
        x.kind === "repository" ||
        (x.kind === "discussion"
          ? await sql("select from discussions where repo=$1 and id::text=$2", [
              id,
              x.target,
            ])
          : x.kind === "comment"
            ? await sql(
                "select from comments c join discussions d on c.thread=d.id where d.repo=$1 and c.id::text=$2",
                [id, x.target],
              )
            : await sql(
                `with recursive h(id) as (select head from branches where repo=$1 union select parent from commits c join h on c.id=h.id) select from files join h on snapshot=id where snapshot::text||'/'||path=$2`,
                [id, x.target],
              )
        ).length;
      if (!ok) throw new Problem("Invalid report target.");
      await sql(
        "insert into reports(actor,repo,kind,target,category,reason) values($1,$2,$3,$4,$5,$6) on conflict do nothing",
        [actor, id, x.kind, x.target, x.category, x.reason],
      );
      return { id };
    }
    if (x.op === "recover") {
      const [v] = await sql("select digest from recovery_keys where repo=$1", [
        id,
      ]);
      if (
        !v ||
        !timingSafeEqual(Buffer.from(v.digest), Buffer.from(digest(x.key)))
      )
        throw new Problem("Invalid management key.", 403);
      await sql("update repositories set owner_id=$1 where id=$2", [actor, id]);
      return { id, key: await rotate(sql, id) };
    }
    if (x.op !== "fork" && actor !== repo.owner_id)
      throw new Problem("Management access required.", 403);
    if (x.op === "replaceKey") return { id, key: await rotate(sql, id) };
    if (x.op === "delete") {
      if (x.confirm !== repo.name)
        throw new Problem("Type the repository name to confirm.");
      await sql("delete from repositories where id=$1", [id]);
      return { id };
    }
    if (x.op === "settings") {
      await sql(
        "update repositories set name=$1,description=$2,language=$3,license=$4,updated=now() where id=$5",
        [x.name, x.description, x.language, x.license, id],
      );
      await tags(sql, id, x.tags);
      return { id };
    }
    const [branch] = await sql(
      "select head from branches where repo=$1 and name=$2",
      [id, x.branch],
    );
    if (branch?.head !== x.head) throw conflict();
    if (x.op === "fork") {
      const [copy] = await sql<{ id: number }>(
        "insert into repositories(owner_id,name,author,origin,description,language,license) select $1,$2,$3,id,description,language,license from repositories where id=$4 returning id",
        [actor, x.name, x.author, id],
      );
      await sql(
        "insert into repository_tags select $1,tag from repository_tags where repo=$2",
        [copy.id, id],
      );
      await sql("insert into branches(repo,name,head) values($1,'main',$2)", [
        copy.id,
        x.head,
      ]);
      return { id: copy.id, key: await rotate(sql, copy.id) };
    }
    if (x.op === "branch") {
      if (
        !(
          await sql(
            "insert into branches(repo,name,head) values($1,$2,$3) on conflict do nothing returning head",
            [id, x.newBranch, x.head],
          )
        ).length
      )
        throw new Problem("Branch already exists.");
    } else if (x.op === "drop") {
      await sql(
        "delete from branches where repo=$1 and name=$2 and name<>'main'",
        [id, x.branch],
      );
    } else {
      const next = await snapshot(sql, actor, x);
      await sql("update branches set head=$1 where repo=$2 and name=$3", [
        next,
        id,
        x.branch,
      ]);
    }
    await sql("update repositories set updated=now() where id=$1", [id]);
    return { id };
  });
}
