"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookMarked,
  Clock3,
  GitFork,
  MessagesSquare,
  Star,
  TrendingUp,
  Hash,
  Code2,
  ArrowRight,
  Settings2,
  KeyRound,
  Plus,
  ShieldCheck,
  MessageSquare,
  Globe,
  ChevronRight,
} from "lucide-react";
import { api } from "@/lib/client";
import type { Feed, Params, Repo, Thread, Result } from "@/lib/types";
import { Banner } from "./banner";
import { Button } from "./ui/button";
import {
  useData,
  useTask,
  Pending,
  Empty,
  StarButton,
  Lang,
  Tags,
  when,
  bytes,
  Modal,
  KeyDialog,
} from "./common";
export function ThreadList({ threads }: { threads: Thread[] }) {
  return threads.length ? (
    <div className="box">
      {threads.map((t) => (
        <Link
          className="row line"
          key={t.id}
          href={"/r/" + t.repo + "/discussions?thread=" + t.id}
        >
          <MessageSquare />
          <div className="min-w-0">
            <strong>{t.title}</strong>
            <small className="block">
              {t.name} · {t.author} · {when(t.updated)}
            </small>
          </div>
          <span className="push mono">{t.replies}</span>
        </Link>
      ))}
    </div>
  ) : (
    <Empty title="No discussions yet">
      <p>Start a thread from a repository’s Discussions tab.</p>
    </Empty>
  );
}
function Card({ r, refresh }: { r: Repo; refresh: () => void }) {
  return (
    <article className="box repoCard">
      <div className="row">
        <BookMarked className="book" />
        <Link className="repoLink" href={"/r/" + r.id}>
          <span className="mono">#{r.id} / </span>
          {r.name}
        </Link>
        <div className="row push">
          {r.owned && (
            <Link title="Settings" href={"/r/" + r.id + "/settings"}>
              <Settings2 />
            </Link>
          )}
          <StarButton repo={r} refresh={refresh} />
        </div>
      </div>
      <small className="row byline">
        {r.author === "Anonymous" && <i className="ghost" />}
        {r.author} <span>·</span>{" "}
        <time title={new Date(r.created).toLocaleString()}>
          {when(r.created)}
        </time>
        {r.origin && <Link href={"/r/" + r.origin}>Fork of #{r.origin}</Link>}
      </small>
      {r.description && <p>{r.description}</p>}
      <div className="row wrap cardMeta">
        <Lang name={r.language} />
        <Tags tags={r.tags} />
        <div className="row numbers">
          <span title="Forks">
            <GitFork />
            {r.forks}
          </span>
          <Link title="Discussions" href={"/r/" + r.id + "/discussions"}>
            <MessagesSquare />
            {r.threads}
          </Link>
          <time title="Last updated">
            <Clock3 />
            {when(r.updated)}
          </time>
        </div>
      </div>
    </article>
  );
}
function Sidebar({ data }: { data: Feed }) {
  return (
    <aside className="stack">
      <section className="box rail">
        <h3 className="row">
          <TrendingUp />
          Trending this week
        </h3>
        {data.trending.map((r, i) => (
          <Link className="row rank" href={"/r/" + r.id} key={r.id}>
            <span className="mono">{i + 1}</span>
            <b>{r.name}</b>
            <small className="row push">
              <Star />
              {r.stars}
            </small>
          </Link>
        ))}
        {!data.trending.length && (
          <small>New commits and community activity will appear here.</small>
        )}
        <Link className="row accent text-[13px]" href="/trending">
          View trending <ArrowRight />
        </Link>
      </section>
      {!!data.languages.length && (
        <section className="box rail">
          <h3 className="row">
            <Code2 />
            Popular languages
          </h3>
          {data.languages.slice(0, 6).map((l) => (
            <Link
              className="row"
              key={l.language}
              href={"/search?language=" + encodeURIComponent(l.language)}
            >
              <Lang name={l.language} />
              <small className="mono push">{l.n}</small>
            </Link>
          ))}
        </section>
      )}
      {!!data.tags.length && (
        <section className="box rail">
          <h3 className="row">
            <Hash />
            Popular tags
          </h3>
          <Tags tags={data.tags.slice(0, 14).map((t) => t.tag)} />
        </section>
      )}
      <section className="box rail">
        <h3 className="row">
          <ShieldCheck />
          Community guidelines
        </h3>
        <small>
          Share code you can publish. Keep private data out of public
          repositories.
        </small>
        <Link className="row accent" href="/guidelines">
          Read the guidelines <ArrowRight />
        </Link>
      </section>
    </aside>
  );
}
function Recover() {
  const [open, set] = useState(false),
    [result, show] = useState<Result>(),
    { busy, run } = useTask();
  if (result) return <KeyDialog result={result} />;
  return (
    <>
      <Button variant="outline" onClick={() => set(true)}>
        <KeyRound />
        Recover access
      </Button>
      {open && (
        <Modal title="Transfer ownership" close={() => set(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              run(async () =>
                show(
                  await api("recover", {
                    id: Number(data.get("id")),
                    key: data.get("key"),
                    confirm: data.has("confirm"),
                  }),
                ),
              );
            }}
          >
            <label>
              Repository number
              <input name="id" type="number" min={1} required />
            </label>
            <label>
              Management key
              <input
                name="key"
                type="password"
                autoComplete="off"
                required
                pattern="[a-f0-9]{64}"
              />
            </label>
            <label className="check">
              <input type="checkbox" name="confirm" required />
              Transfer ownership to this browser and invalidate the old key.
            </label>
            <Button disabled={busy}>Transfer ownership</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
const headings: Record<string, string> = {
  explore: "Repositories",
  mine: "My repositories",
  starred: "Starred",
  trending: "Trending",
  discussions: "Discussions",
  search: "Search results",
};
export function Dashboard({ scope, p }: { scope: string; p: Params }) {
  const router = useRouter();
  const trend = scope === "trending",
    mine = scope === "mine",
    discussion = scope === "discussions";
  const page = Number(p.page) || 1,
    sort = p.sort || (trend ? "trending" : mine ? "updated" : "latest");
  const { data, error, refresh } = useData<Feed>("feed", {
    ...p,
    scope,
    page,
    sort,
  });
  const base = scope === "explore" ? "/" : "/" + scope;
  function href(k: string, v: string) {
    const s = new URLSearchParams(p);
    s.delete("page");
    if (v) s.set(k, v);
    else s.delete(k);
    return base + "?" + s;
  }
  const choose = (k: string, v: string) => router.push(href(k, v));
  return (
    <>
      {scope === "explore" && <Banner />}
      <div className="columns">
        <section className="stack min-w-0">
          <div className="row wrap toolbar">
            <h1 className="row">
              {scope === "explore" && <Globe />}
              {headings[scope]}
            </h1>
            {mine && <Recover />}
            {discussion ? (
              <Link className="accent push" href="/">
                Browse repositories
              </Link>
            ) : (
              <div className="row push wrap">
                {trend && (
                  <select
                    aria-label="Period"
                    value={p.period || "week"}
                    onChange={(e) => choose("period", e.target.value)}
                  >
                    <option value="day">Today</option>
                    <option value="week">This week</option>
                    <option value="month">This month</option>
                    <option value="all">All time</option>
                  </select>
                )}
                <select
                  aria-label="Language"
                  value={p.language || ""}
                  onChange={(e) => choose("language", e.target.value)}
                >
                  <option value="">All languages</option>
                  {data?.languages.map((l) => (
                    <option key={l.language}>{l.language}</option>
                  ))}
                </select>
                {!trend && (
                  <select
                    aria-label="Sort"
                    value={sort}
                    onChange={(e) => choose("sort", e.target.value)}
                  >
                    {Object.entries({
                      latest: "Latest",
                      updated: "Recently updated",
                      stars: "Most starred",
                      discussed: "Most discussed",
                      forks: "Most forked",
                      trending: "Trending",
                    }).map(([v, t]) => (
                      <option key={v} value={v}>
                        {t}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>
          {scope === "search" && (
            <form className="row wrap" action="/search">
              <input
                name="q"
                aria-label="Search term"
                placeholder="Repositories, names or discussions"
                defaultValue={p.q}
              />
              <input
                name="tag"
                placeholder="Tag"
                aria-label="Tag"
                defaultValue={p.tag}
              />
              <input type="hidden" name="language" value={p.language || ""} />
              <input type="hidden" name="sort" value={sort} />
              <Button>Search</Button>
            </form>
          )}
          {trend && (
            <details className="box pad">
              <summary>How ranking works</summary>
              <p>
                During the selected period, a fork earns 5 points, a star 3, a
                discussion 2 and each post 1. A recent branch tip adds 1. We
                divide by 1 plus the repository’s age in weeks.
              </p>
            </details>
          )}
          {mine && (
            <p>
              Only this anonymous browser session manages these repositories.
              Save each management key to recover access if you clear browser
              data.
            </p>
          )}
          {!data ? (
            <Pending error={error} />
          ) : (
            <>
              {mine && (
                <div className="box pad row wrap">
                  {data.stats.total} owned · {data.stats.forks} forks ·{" "}
                  {data.stats.stars} stars · {data.stats.commits} commits ·{" "}
                  {bytes(data.stats.bytes)} stored
                </div>
              )}
              {!discussion &&
                (data.repos.length ? (
                  data.repos.map((r) => (
                    <Card key={r.id} r={r} refresh={refresh} />
                  ))
                ) : (
                  <Empty
                    title={
                      scope === "starred"
                        ? "No starred repositories yet"
                        : p.q || p.tag || p.language
                          ? "No matching repositories"
                          : "No repositories yet"
                    }
                  >
                    {scope === "starred" || p.q || p.tag || p.language ? (
                      <Link href="/" className="accent">
                        Explore all repositories
                      </Link>
                    ) : scope === "explore" ? (
                      <p className="muted">
                        Create the first public project to start the feed.
                      </p>
                    ) : (
                      <Button asChild>
                        <Link href="/new">
                          <Plus />
                          Create repository
                        </Link>
                      </Button>
                    )}
                  </Empty>
                ))}
              {scope === "search" && (
                <h2 className="row">
                  <MessagesSquare />
                  Discussions
                </h2>
              )}
              {(discussion || scope === "search") && (
                <ThreadList threads={data.threads} />
              )}
              <div className="row">
                {page > 1 && (
                  <Link
                    className="btn outlineBtn"
                    href={href("page", String(page - 1))}
                  >
                    Previous
                  </Link>
                )}
                {data.more && (
                  <Link
                    className="btn outlineBtn push"
                    href={href("page", String(page + 1))}
                  >
                    Next <ChevronRight />
                  </Link>
                )}
              </div>
            </>
          )}
        </section>
        {data && <Sidebar data={data} />}
      </div>
    </>
  );
}
export function Random() {
  const { data, error } = useData<{ id: number | null }>("random", {});
  const router = useRouter();
  useEffect(() => {
    if (data?.id) router.replace("/r/" + data.id);
  }, [data, router]);
  return data?.id === null ? (
    <Empty title="No repositories to pick from">
      <Link className="accent" href="/new">
        Create the first repository
      </Link>
    </Empty>
  ) : (
    <Pending error={error} />
  );
}
