import { Problem, type Sql, type DB } from "./db";
import { contents } from "./storage";
import type { Query } from "../lib/validation";
import type { Entry, Repo, Snapshot, Thread, Post } from "../lib/types";
const columns = `r.id,r.name,r.description,r.author,r.language,r.license,r.created,r.updated,
 (select id from repositories where id=r.origin and not hidden) origin,
 coalesce(r.owner_id=$1::uuid,false) owned,
 exists(select from stars where repo=r.id and actor=$1) starred,
 array(select tag from repository_tags where repo=r.id order by tag) tags,
 (select count(*)::int from stars where repo=r.id) stars,
 (select count(*)::int from repositories where origin=r.id and not hidden) forks,
 (select count(*)::int from discussions where repo=r.id and not hidden) threads`;
const threadColumns = `d.id,d.repo,d.title,d.updated,r.name,
 coalesce((select author from comments where thread=d.id and not hidden order by id limit 1),'Anonymous') author,
 greatest(0,(select count(*)::int from comments where thread=d.id and not hidden)-1) replies`;
export async function feed(sql: Sql, actor: string | null, x: Query) {
  const days = { day: 1, week: 7, month: 30, all: 99999 }[x.period];
  const base = `with window_start as (select now()-$2::int*interval '1 day' since),
 ranked as (select ${columns}, round((
 3*(select count(*) from stars where repo=r.id and created>=since)+
 5*(select count(*) from repositories where origin=r.id and created>=since and not hidden)+
 2*(select count(*) from discussions where repo=r.id and created>=since and not hidden)+
 (select count(*) from comments c join discussions d on d.id=c.thread where d.repo=r.id and c.created>=since and not c.hidden and not d.hidden)+
 (case when exists(select from branches b join commits k on k.id=b.head where b.repo=r.id and k.created>=since) then 1 else 0 end)
 )/(1+extract(epoch from now()-r.created)/604800),4)::float8 score
 from repositories r cross join window_start where not r.hidden)`;
  const filter = ` from ranked where
 ($3='' or id::text=trim(leading '#' from $3) or
 to_tsvector('simple',name||' '||description||' '||author||' '||language) @@ plainto_tsquery('simple',$3)
 or position(lower($3) in lower(name||' '||description||' '||author||' '||language||' '||array_to_string(tags,' ')))>0)
 and ($4='' or language=$4) and ($5='' or $5=any(tags))
 and ($6<>'mine' or owned) and ($6<>'starred' or starred)`;
  const sorts: Record<string, string> = {
    updated: "updated",
    stars: "stars",
    forks: "forks",
    discussed: "threads",
    trending: "score",
    latest: "created",
  };
  const sort = Object.hasOwn(sorts, x.sort) ? sorts[x.sort] : "created";
  const args = [actor, days, x.q, x.language, x.tag, x.scope];
  const repos = await sql<Repo>(
    base +
      " select *" +
      filter +
      " order by " +
      sort +
      " desc,id desc limit 13 offset $7",
    [...args, (x.page - 1) * 12],
  );
  const trending = await sql<Repo>(
    base +
      " select * from ranked where score>0 order by score desc,id desc limit 5",
    [actor, 7],
  );
  const languages = await sql<{ language: string; n: number }>(
    "select language,count(*)::int n from repositories where not hidden group by language order by n desc,language",
  );
  const tags = await sql<{ tag: string; n: number }>(
    "select tag,count(*)::int n from repository_tags join repositories on repo=id where not hidden group by tag order by n desc,tag limit 24",
  );
  const threads = await sql<Thread>(
    `select ${threadColumns} from discussions d join repositories r on r.id=d.repo where not d.hidden and not r.hidden and
 ($1='' or position(lower($1) in lower(d.title))>0 or exists(select from comments where thread=d.id and not hidden and (to_tsvector('simple',body) @@ plainto_tsquery('simple',$1) or position(lower($1) in lower(author||' '||body))>0)))
 and ($2='' or r.language=$2) and ($3='' or exists(select from repository_tags where repo=r.id and tag=$3))
 order by d.updated desc limit 13 offset $4`,
    [x.q, x.language, x.tag, (x.page - 1) * 12],
  );
  const [stats] = await sql<import("../lib/types").Feed["stats"]>(
    `with recursive owned as (select id,origin from repositories where not hidden and ($1<>'mine' or owner_id=$2::uuid)),
 history(id) as (select head from branches join owned on repo=owned.id union select c.parent from commits c join history h on c.id=h.id where c.parent is not null)
 select count(*)::int total,count(origin)::int forks,(select count(*)::int from stars join owned on repo=owned.id) stars,
 (select count(*)::int from history) commits, (select coalesce(sum(bytes),0)::float from objects where hash in (select hash from files join history on snapshot=id)) bytes from owned`,
    [x.scope, actor],
  );
  const more =
    x.scope === "discussions"
      ? threads.length > 12
      : repos.length > 12 || (x.scope === "search" && threads.length > 12);
  return {
    repos: repos.slice(0, 12),
    trending,
    languages,
    tags,
    threads: threads.slice(0, 12),
    stats,
    more,
  };
}
export const lineage = `with recursive history as (
 select c.*,0 depth from commits c where id=$1 union all select c.*,h.depth+1 from commits c join history h on c.id=h.parent)`;
export async function manifest(sql: Sql, id: string | null) {
  return sql<Entry>(
    `select path,hash,bytes,changed,message,commits.created from files join objects using(hash) join commits on changed=id where snapshot=$1 order by path`,
    [id],
  );
}
export async function read(db: DB, actor: string | null, x: Query) {
  return db.transaction(async (sql) => {
    if (x.op === "feed") return feed(sql, actor, x);
    if (x.op === "random")
      return (
        (
          await sql(
            "select id from repositories where not hidden order by random() limit 1",
          )
        )[0] ?? { id: null }
      );
    const [repo] = await sql<Repo>(
      "select " + columns + " from repositories r where r.id=$2 and not hidden",
      [actor, x.id ?? null],
    );
    if (!repo) throw new Problem("Repository unavailable.", 404);
    const branches = await sql<{ name: string; head: string }>(
      "select name,head from branches where repo=$1 order by name",
      [repo.id],
    );
    const current = branches.find((b) => b.name === x.branch);
    if (!current) throw new Problem("Branch unavailable.", 404);
    const history = await sql<Snapshot>(
      lineage +
        "select id,parent,message,details,author,created from history order by depth",
      [current.head],
    );
    const snapshot = history.find((c) => c.id === (x.snapshot ?? current.head));
    if (!snapshot) throw new Problem("Version unavailable.", 404);
    if (x.op === "file") {
      const [f] = await sql(
        "select hash from files where snapshot=$1 and path=$2",
        [snapshot.id, x.path ?? null],
      );
      if (!f) throw new Problem("File unavailable.", 404);
      return contents(sql, db.local, f.hash);
    }
    const files = await manifest(sql, snapshot.id),
      previous = await manifest(sql, snapshot.parent);
    const threads = await sql<Thread>(
      `select ${threadColumns} from discussions d join repositories r on r.id=d.repo where d.repo=$1 and not d.hidden order by d.updated desc`,
      [repo.id],
    );
    const posts = x.thread
      ? await sql<Post>(
          `select c.id,thread,author,body,c.created,coalesce(actor=$1::uuid,false) owned from comments c join discussions d on thread=d.id where d.repo=$2 and thread=$3 and not c.hidden and not d.hidden order by c.id`,
          [actor, repo.id, x.thread],
        )
      : [];
    const changes = x.path
      ? await sql(
          lineage +
            `select h.id from history h left join files a on a.snapshot=h.id and a.path=$2 left join files b on b.snapshot=h.parent and b.path=$2 where a.hash is distinct from b.hash`,
          [current.head, x.path],
        )
      : [];
    return {
      repo,
      branches,
      history,
      snapshot,
      files,
      previous,
      threads,
      posts,
      changes: changes.map((x) => x.id),
    };
  });
}
