"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  BookMarked,
  GitFork,
  Download,
  Link2,
  Code2,
  GitCommitHorizontal,
  GitBranch,
  MessagesSquare,
  Settings,
  Folder,
  FileText,
  Plus,
  Upload,
  BookOpen,
  ChevronRight,
} from "lucide-react";
import { api, download } from "@/lib/client";
import type { Detail, Params, Result, Entry } from "@/lib/types";
import { language, colors } from "@/lib/validation";
import { Button } from "./ui/button";
import {
  Pending,
  useData,
  useTask,
  Empty,
  Tags,
  StarButton,
  copy,
  Modal,
  KeyDialog,
  NameField,
  when,
  bytes,
  Report,
  Lang,
} from "./common";
import { RepoForm } from "./repo-form";
import { FileView, MarkdownFile } from "./viewer";
import { Versions } from "./versions";
import { Discussions } from "./discussions";
const Editor = dynamic(() => import("./editor"), {
  ssr: false,
  loading: () => <Pending />,
});
export type View = {
  d: Detail;
  tab: string;
  path: string;
  branch: string;
  head: string;
  url: (tab?: string, path?: string, extra?: Params) => string;
  file: (path: string, snapshot?: string) => Promise<Blob>;
  refresh: () => void;
};
export function Repository({
  id,
  tab,
  path,
  p,
}: {
  id: number;
  tab: string;
  path: string;
  p: Params;
}) {
  const router = useRouter(),
    branch = p.branch || "main";
  const snapshot = tab === "commit" ? path : p.snapshot;
  const thread = p.thread ? Number(p.thread) : undefined;
  const {
    data: d,
    error,
    refresh,
  } = useData<Detail>("detail", {
    id,
    branch,
    snapshot,
    thread,
    path: ["blob", "edit"].includes(tab) ? path : undefined,
  });
  const [fork, setFork] = useState(false),
    [result, show] = useState<Result>(),
    { busy, run } = useTask();
  if (!d) return <Pending error={error} />;
  const { repo: r, branches, files, history } = d,
    head = branches.find((b) => b.name === branch)!.head;
  function url(t = "code", f = "", extra: Params = {}) {
    const q = new URLSearchParams({ branch, ...extra });
    return (
      "/r/" +
      id +
      (t === "code" ? "" : "/" + t) +
      (f ? "/" + f.split("/").map(encodeURIComponent).join("/") : "") +
      "?" +
      q
    );
  }
  const file = (path: string, snapshot = d.snapshot.id) =>
    api<Blob>("file", { id, branch, snapshot, path });
  const view = { d, tab, path, branch, head, url, file, refresh };
  const archive = () =>
    run(async () => {
      const Zip = (await import("jszip")).default,
        zip = new Zip();
      for (let i = 0; i < files.length; i += 5)
        await Promise.all(
          files.slice(i, i + 5).map(async (f) => {
            zip.file(f.path, await file(f.path));
          }),
        );
      download(
        await zip.generateAsync({ type: "blob" }),
        r.name + "-" + branch + ".zip",
      );
    });
  const tabs = [
    ["code", "Code", Code2],
    ["commits", "Commits", GitCommitHorizontal],
    ["branches", "Branches", GitBranch],
    ["discussions", "Discussions", MessagesSquare],
    ...(r.owned ? [["settings", "Settings", Settings] as const] : []),
  ] as const;
  const active =
    tab === "commit"
      ? "commits"
      : tabs.some((t) => t[0] === tab)
        ? tab
        : "code";
  return (
    <section className="stack">
      <div className="row wrap">
        <BookMarked />
        <h1 className="break-all">
          <Link href={url()}>
            <small className="mono">#{id} / </small>
            {r.name}
          </Link>
        </h1>
        <small className="badge">Public</small>
        <div className="row wrap actions">
          <StarButton repo={r} refresh={refresh} />
          <Button size="sm" variant="outline" onClick={() => setFork(true)}>
            <GitFork />
            Fork {r.forks}
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={archive}>
            <Download />
            {busy ? "Working…" : "Download ZIP"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            title="Copy link"
            aria-label="Copy link"
            onClick={() => copy(location.href)}
          >
            <Link2 />
          </Button>
          <Report id={id} kind="repository" />
        </div>
      </div>
      <small>
        By {r.author} · Created{" "}
        {new Date(r.created).toLocaleDateString("en-GB")}{" "}
        {r.origin && (
          <Link className="accent" href={"/r/" + r.origin}>
            {" "}
            · Forked from #{r.origin}
          </Link>
        )}
      </small>
      <div className="tabs row">
        {tabs.map(([t, label, Icon]) => (
          <Link
            key={t}
            className={"row " + (active === t ? "active" : "")}
            href={url(t)}
          >
            <Icon />
            {label}
            {(t === "commits" || t === "discussions") && (
              <span className="tabCount">
                {t === "commits" ? history.length : r.threads}
              </span>
            )}
          </Link>
        ))}
      </div>
      {active === "code" && !["edit", "upload", "add"].includes(tab) && (
        <div className="row wrap">
          <GitBranch />
          <select
            aria-label="Branch"
            value={branch}
            onChange={(e) =>
              router.push(url("code", "", { branch: e.target.value }))
            }
          >
            {branches.map((b) => (
              <option key={b.name}>{b.name}</option>
            ))}
          </select>
          {snapshot ? (
            <>
              <span className="mono">Version {snapshot.slice(0, 8)}</span>
              <Link className="accent" href={url()}>
                Latest version
              </Link>
            </>
          ) : (
            r.owned &&
            tab !== "blob" && (
              <>
                <Button asChild variant="outline" size="sm" className="push">
                  <Link href={url("add", path)}>
                    <Plus />
                    Add file
                  </Link>
                </Button>
                <Button asChild size="sm">
                  <Link href={url("upload", path)}>
                    <Upload />
                    Upload files
                  </Link>
                </Button>
              </>
            )
          )}
        </div>
      )}
      {tab === "settings" ? (
        r.owned ? (
          <RepoForm repo={r} />
        ) : (
          <Empty title="Management access required" />
        )
      ) : tab === "blob" ? (
        <FileView {...view} />
      ) : ["add", "edit", "upload"].includes(tab) ? (
        r.owned && !snapshot ? (
          <Editor {...view} />
        ) : (
          <Empty title="Management access required" />
        )
      ) : tab === "discussions" ? (
        <Discussions {...view} thread={thread} />
      ) : ["commits", "branches", "commit"].includes(tab) ? (
        <Versions {...view} />
      ) : (
        <Explorer {...view} />
      )}
      {fork && (
        <Modal title={"Fork " + r.name} close={() => setFork(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const v = Object.fromEntries(new FormData(e.currentTarget));
              run(async () => {
                show(await api("fork", { id, branch, head, ...v }));
                setFork(false);
              });
            }}
          >
            <p>
              Copy the current tip of {branch} and its history into an
              independent public repository.
            </p>
            <label>
              Repository name
              <input
                name="name"
                required
                defaultValue={r.name}
                maxLength={80}
              />
            </label>
            <NameField />
            <Button disabled={busy}>Create fork</Button>
          </form>
        </Modal>
      )}
      {result && <KeyDialog result={result} />}
    </section>
  );
}
export function crumbs(v: View) {
  const parts = v.path ? v.path.split("/") : [];
  const extra: Params =
    v.d.snapshot.id !== v.head ? { snapshot: v.d.snapshot.id } : {};
  return (
    <div className="row wrap mono text-[13px] break-all">
      <Link className="accent" href={v.url("code", "", extra)}>
        {v.d.repo.name}
      </Link>
      {parts.map((s, i) => (
        <span className="row" key={i}>
          <ChevronRight />
          {i === parts.length - 1 ? (
            s
          ) : (
            <Link
              className="accent"
              href={v.url("tree", parts.slice(0, i + 1).join("/"), extra)}
            >
              {s}
            </Link>
          )}
        </span>
      ))}
    </div>
  );
}
function Explorer(v: View) {
  const {
    d: { files, repo, snapshot, history },
    url,
    head,
    path,
  } = v;
  const extra: Params = snapshot.id !== head ? { snapshot: snapshot.id } : {};
  const prefix = path ? path + "/" : "";
  const items = new Map<string, { f: Entry; dir: boolean }>(),
    sizes: Record<string, number> = {};
  let total = 0;
  for (const f of files) {
    const lang = language(f.path);
    sizes[lang] = (sizes[lang] || 0) + f.bytes;
    total += f.bytes;
    if (!f.path.startsWith(prefix)) continue;
    const [base, ...rest] = f.path.slice(prefix.length).split("/");
    const old = items.get(base);
    if (!old || old.f.created < f.created)
      items.set(base, { dir: !!rest.length, f });
  }
  const readme = files.find(
    (f) => f.path.toLowerCase() === (prefix + "readme.md").toLowerCase(),
  );
  const sorted = [...items].sort(
    ([a, x], [b, y]) => Number(y.dir) - Number(x.dir) || a.localeCompare(b),
  );
  return (
    <div className="columns">
      <div className="stack">
        {crumbs(v)}
        <div className="box">
          <Link className="line row latest" href={url("commit", snapshot.id)}>
            <GitCommitHorizontal />
            <strong>{snapshot.author}</strong>
            <span className="truncate">{snapshot.message}</span>
            <small className="push mono">{snapshot.id.slice(0, 8)}</small>
          </Link>
          {sorted.map(([name, { f, dir }]) => (
            <div className="fileRow line" key={name}>
              <Link
                className="row"
                href={url(dir ? "tree" : "blob", prefix + name, extra)}
              >
                {dir ? (
                  <Folder fill="currentColor" className="accent" />
                ) : (
                  <FileText />
                )}
                {name}
              </Link>
              <small className="truncate">{f.message}</small>
              <small>{dir ? "" : bytes(f.bytes)}</small>
              <small>{when(f.created)}</small>
            </div>
          ))}
          {!items.size && <p className="pad muted">No files in this folder.</p>}
        </div>
        <section className="box">
          <h3 className="line row">
            <BookOpen />
            README.md
          </h3>
          {readme ? (
            <MarkdownFile view={v} path={readme.path} />
          ) : (
            <p className="pad muted">No README.md in this folder yet.</p>
          )}
        </section>
      </div>
      <aside className="box rail">
        <h3>About</h3>
        <p>{repo.description || "No description provided."}</p>
        <Tags tags={repo.tags} />
        <small>License · {repo.license}</small>
        <small>
          {repo.stars} stars · {repo.forks} forks · {bytes(total)}
        </small>
        <h3>Languages</h3>
        {total > 0 ? (
          <>
            <div className="flex h-2 rounded overflow-hidden">
              {Object.entries(sizes).map(([l, n]) => (
                <i
                  key={l}
                  style={{
                    width: (100 * n) / total + "%",
                    background: colors[l] || "#aaa",
                  }}
                />
              ))}
            </div>
            {Object.entries(sizes).map(([l, n]) => (
              <div className="row" key={l}>
                <Lang name={l} />
                <small className="push">
                  {((100 * n) / total).toFixed(1)}%
                </small>
              </div>
            ))}
          </>
        ) : (
          <Lang name={repo.language} />
        )}
        <h3>Commit labels</h3>
        <small>
          {[...new Set(history.map((h) => h.author))].join(", ")} · unverified
        </small>
      </aside>
    </div>
  );
}
