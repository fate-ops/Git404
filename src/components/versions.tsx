"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import { diffLines } from "diff";
import { GitBranch, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "./ui/button";
import { api } from "@/lib/client";
import { language } from "@/lib/validation";
import { useTask, NameField, Modal, when, Pending } from "./common";
import type { View } from "./repository";
export function CommitForm({
  view: v,
  message,
  build,
  onDone,
}: {
  view: View;
  message: string;
  build?: (
    progress: (n: number) => void,
  ) => Promise<{ hash: string; path: string }[]>;
  onDone?: () => void;
}) {
  const router = useRouter(),
    { busy, run } = useTask(),
    [progress, step] = useState(0);
  return (
    <form
      className="box pad stack"
      onSubmit={(e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget));
        run(async () => {
          const files = await build?.(step);
          await api(build ? "commit" : "restore", {
            ...values,
            files: files?.map(({ path, hash }) => ({ path, hash })),
            id: v.d.repo.id,
            head: v.head,
            branch: v.branch,
            snapshot: v.d.snapshot.id,
          });
          onDone?.();
          router.push(v.url());
        });
      }}
    >
      <h3>Commit to {v.branch}</h3>
      <label>
        Commit message
        <input
          name="message"
          defaultValue={message.slice(0, 150)}
          required
          maxLength={150}
        />
      </label>
      <label>
        Extended description
        <textarea name="details" maxLength={2000} />
      </label>
      <NameField />
      <small>Changes will be public. Check for secrets first.</small>
      <Button disabled={busy}>
        {busy
          ? "Saving · " + progress + " files uploaded"
          : build
            ? "Commit changes"
            : "Restore as new commit"}
      </Button>
    </form>
  );
}
export function Diff({ before, after }: { before: string; after: string }) {
  const [split, set] = useState(false);
  const changes = useMemo(
    () =>
      before.length + after.length > 300000
        ? undefined
        : diffLines(before, after, { timeout: 200, maxEditLength: 5000 }),
    [before, after],
  );
  if (!changes)
    return (
      <p className="pad">
        Changes exceed the inline preview limit. Compare the individual
        versions.
      </p>
    );
  let left = 0,
    right = 0,
    added = 0,
    deleted = 0;
  const rows = changes.flatMap((c) =>
    c.value
      .split("\n")
      .slice(0, c.count)
      .map((line) => {
        const a = c.added ? null : ++left,
          b = c.removed ? null : ++right;
        if (c.added) added++;
        if (c.removed) deleted++;
        return (
          <div
            className={c.added ? "ins" : c.removed ? "del" : ""}
            key={left + "-" + right}
          >
            <span>{a}</span>
            {split && <code>{a ? line : ""}</code>}
            <span>{b}</span>
            <code>
              {split
                ? b
                  ? line
                  : ""
                : (c.added ? "+ " : c.removed ? "- " : "  ") + line}
            </code>
          </div>
        );
      }),
  );
  return (
    <div className="stack">
      <div className="row">
        <b className="positive">+{added}</b>
        <b className="warning">−{deleted}</b>
        <Button
          variant="outline"
          size="sm"
          className="push"
          type="button"
          onClick={() => set(!split)}
        >
          {split ? "Unified" : "Side by side"}
        </Button>
      </div>
      <div className={"diff mono " + (split ? "double" : "")}>{rows}</div>
    </div>
  );
}
function Compare({ v, path }: { v: View; path: string }) {
  const [pair, set] = useState<string[]>(),
    [error, fail] = useState("");
  const { snapshot, previous, files } = v.d;
  useEffect(() => {
    if (language(path) === "Image") return;
    const get = (exists: boolean, id: string) =>
      exists ? v.file(path, id).then((b) => b.text()) : Promise.resolve("");
    Promise.all([
      get(
        previous.some((f) => f.path === path),
        snapshot.parent!,
      ),
      get(
        files.some((f) => f.path === path),
        snapshot.id,
      ),
    ])
      .then(set)
      .catch((e) => fail(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot.id, path]);
  if (language(path) === "Image") return <p>Image changed.</p>;
  return pair ? (
    <Diff before={pair[0]} after={pair[1]} />
  ) : (
    <Pending error={error} />
  );
}
export function Versions(v: View) {
  const {
    tab,
    d: { repo, branches, history, snapshot, files, previous },
    branch,
    head,
    url,
  } = v;
  const { busy, run } = useTask(),
    router = useRouter();
  const [restore, show] = useState(false),
    [drop, remove] = useState(""),
    [selected, select] = useState("");
  const base = { id: repo.id, head, branch };
  if (tab === "branches")
    return (
      <>
        {repo.owned && (
          <form
            className="row wrap"
            onSubmit={(e) => {
              e.preventDefault();
              const newBranch = String(
                new FormData(e.currentTarget).get("branch"),
              );
              run(async () => {
                await api("branch", { ...base, newBranch });
                router.push(url("code", "", { branch: newBranch }));
              });
            }}
          >
            <input
              name="branch"
              aria-label="New branch"
              required
              maxLength={64}
              placeholder={"New branch from " + branch}
            />
            <Button disabled={busy}>Create branch</Button>
          </form>
        )}
        <div className="box">
          {branches.map((b) => (
            <div key={b.name} className="line row">
              <GitBranch />
              <Link
                className="accent"
                href={url("code", "", { branch: b.name })}
              >
                {b.name}
              </Link>
              <small>{b.name === "main" ? "Protected" : ""}</small>
              <code className="push">{b.head.slice(0, 8)}</code>
              {repo.owned && b.name !== "main" && (
                <button
                  aria-label={"Delete " + b.name}
                  onClick={() => remove(b.name)}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          ))}
        </div>
        {drop && (
          <Modal title={"Delete branch " + drop + "?"} close={() => remove("")}>
            <p>Versions unique to this branch will become inaccessible.</p>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("drop", {
                    ...base,
                    branch: drop,
                    head: branches.find((b) => b.name === drop)!.head,
                  });
                  remove("");
                  if (drop === branch)
                    router.push(url("code", "", { branch: "main" }));
                  else v.refresh();
                })
              }
            >
              Delete branch
            </Button>
          </Modal>
        )}
      </>
    );
  if (tab === "commits")
    return (
      <div className="box">
        {history.map((h) => (
          <Link className="row line" key={h.id} href={url("commit", h.id)}>
            <div>
              <strong>{h.message}</strong>
              <small className="block">
                {h.author} · {when(h.created)}
              </small>
            </div>
            <code className="push accent">{h.id.slice(0, 8)}</code>
          </Link>
        ))}
      </div>
    );
  const paths = [...new Set([...files, ...previous].map((f) => f.path))].filter(
    (p) =>
      files.find((f) => f.path === p)?.hash !==
      previous.find((f) => f.path === p)?.hash,
  );
  const active = selected || paths[0];
  return (
    <>
      <div className="box pad stack">
        <h2>{snapshot.message}</h2>
        {snapshot.details && <p>{snapshot.details}</p>}
        <small>
          {snapshot.author} · {when(snapshot.created)} · Snapshot {snapshot.id}
        </small>
        <div className="row wrap">
          <Button asChild variant="outline">
            <Link href={url("code", "", { snapshot: snapshot.id })}>
              Browse version
            </Link>
          </Button>
          {repo.owned && snapshot.id !== head && (
            <Button onClick={() => show(true)}>
              <RotateCcw />
              Restore
            </Button>
          )}
        </div>
      </div>
      {active ? (
        <div className="box pad stack">
          <select
            aria-label="Changed file"
            value={active}
            onChange={(e) => select(e.target.value)}
          >
            {paths.map((path) => (
              <option key={path}>{path}</option>
            ))}
          </select>
          <Compare key={active} v={v} path={active} />
        </div>
      ) : (
        <p>No files changed.</p>
      )}
      {restore && (
        <Modal title="Restore this version?" close={() => show(false)}>
          <p>
            All files on {branch} will match this snapshot. Existing commits
            stay in history.
          </p>
          <CommitForm view={v} message={"Restore " + snapshot.id.slice(0, 8)} />
        </Modal>
      )}
    </>
  );
}
