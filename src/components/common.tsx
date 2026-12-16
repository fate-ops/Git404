"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import Link from "next/link";
import {
  AlertCircle,
  Copy,
  Download,
  FolderOpen,
  KeyRound,
  Star,
  X,
  Flag,
} from "lucide-react";
import { api, download } from "@/lib/client";
import { categories, colors } from "@/lib/validation";
import type { Repo, Result } from "@/lib/types";
import { Button } from "./ui/button";
export function useData<T>(op: string, args: object) {
  const key = JSON.stringify(args);
  const [counter, set] = useState(0);
  const [state, update] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    let live = true;
    api<T>(op, JSON.parse(key))
      .then((data) => {
        if (live) update({ key, data });
      })
      .catch((e) => {
        if (live) update({ key, error: e.message });
      });
    return () => {
      live = false;
    };
  }, [key, op, counter]);
  return {
    ...(state?.key === key ? state : {}),
    refresh: () => set((n) => n + 1),
  };
}
export function useTask() {
  const [busy, set] = useState(false);
  const lock = useRef(false);
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    set(true);
    lock.current = true;
    try {
      await task();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Please try again.");
    } finally {
      lock.current = false;
      set(false);
    }
  }
  return { busy, run };
}
export function Pending({ error }: { error?: string }) {
  return error ? (
    <div className="box empty">
      <AlertCircle />
      <h2>{error}</h2>
      <Button onClick={() => location.reload()} variant="outline">
        Try again
      </Button>
    </div>
  ) : (
    <div role="status" aria-label="Loading" className="stack">
      {[1, 2, 3].map((i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="box empty">
      <FolderOpen />
      <h2>{title}</h2>
      {children}
    </div>
  );
}
export function when(date: string) {
  const seconds = Math.max(0, (Date.now() - Date.parse(date)) / 1000);
  return seconds < 60
    ? "just now"
    : seconds < 3600
      ? Math.floor(seconds / 60) + "m ago"
      : seconds < 86400
        ? Math.floor(seconds / 3600) + "h ago"
        : seconds < 604800
          ? Math.floor(seconds / 86400) + "d ago"
          : new Date(date).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            });
}
export function bytes(n: number) {
  return n < 1024
    ? n + " B"
    : n < 1048576
      ? (n / 1024).toFixed(1) + " KB"
      : (n / 1048576).toFixed(2) + " MB";
}
export function Lang({ name }: { name: string }) {
  return (
    <span className="row lang">
      <i style={{ background: colors[name] || "#999" }} />
      {name}
    </span>
  );
}
export function Tags({ tags }: { tags: string[] }) {
  return (
    <div className="row wrap tags">
      {tags.map((tag) => (
        <Link key={tag} href={"/search?tag=" + encodeURIComponent(tag)}>
          {tag}
        </Link>
      ))}
    </div>
  );
}
export function StarButton({
  repo,
  refresh,
}: {
  repo: Repo;
  refresh: () => void;
}) {
  const { busy, run } = useTask();
  return (
    <Button
      className={repo.starred ? "accent" : ""}
      variant="outline"
      size="sm"
      aria-pressed={repo.starred}
      aria-label={repo.starred ? "Unstar" : "Star"}
      disabled={busy}
      onClick={() =>
        run(async () => {
          await api("star", { id: repo.id, value: !repo.starred });
          refresh();
        })
      }
    >
      <Star fill={repo.starred ? "currentColor" : "none"} />
      {repo.stars}
    </Button>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close?: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close?.();
      }}
    >
      <div className="row">
        <h2>{title}</h2>
        {close && (
          <button className="push" onClick={close} aria-label="Close">
            <X />
          </button>
        )}
      </div>
      {children}
    </dialog>
  );
}
export function copy(text: string) {
  if (!navigator.clipboard) {
    toast.error("Clipboard access is unavailable.");
    return;
  }
  navigator.clipboard
    .writeText(text)
    .then(() => toast.success("Copied"))
    .catch(() => toast.error("Clipboard access blocked."));
}
export function KeyDialog({ result }: { result: Result }) {
  const router = useRouter();
  return (
    <Modal title={"Management key for #" + result.id}>
      <p>
        Save this key now. It appears only once. Anyone with it can take
        ownership. Losing your browser data without this key may permanently
        remove your access.
      </p>
      <code className="box pad break-all">{result.key}</code>
      <div className="row wrap">
        <Button variant="outline" onClick={() => copy(result.key!)}>
          <Copy />
          Copy
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            download(
              new Blob(["Git404 repository #" + result.id + "\n" + result.key]),
              "git404-" + result.id + ".txt",
            )
          }
        >
          <Download />
          Download key
        </Button>
      </div>
      <Button onClick={() => router.push("/r/" + result.id)}>
        <KeyRound />I saved my key
      </Button>
    </Modal>
  );
}
export function Report({
  id,
  kind,
  target = "",
}: {
  id: number;
  kind: string;
  target?: string;
}) {
  const [open, set] = useState(false),
    { busy, run } = useTask();
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        title={"Report " + kind}
        aria-label={"Report " + kind}
        onClick={() => set(true)}
      >
        <Flag />
      </Button>
      {open && (
        <Modal title={"Report " + kind} close={() => set(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const values = Object.fromEntries(new FormData(e.currentTarget));
              run(async () => {
                await api("report", { id, kind, target, ...values });
                set(false);
                toast.success("Report submitted.");
              });
            }}
          >
            <label>
              Category
              <select name="category">
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Details
              <textarea name="reason" maxLength={1000} />
            </label>
            <Button disabled={busy}>Send report</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function NameField() {
  return (
    <label>
      Display name <small>Optional · unverified</small>
      <input name="author" maxLength={32} placeholder="Anonymous" />
    </label>
  );
}
export function useDirty(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    const confirm = (e: MouseEvent) => {
      if (
        (e.target as Element).closest("a[href]") &&
        !window.confirm("Discard unsaved changes?")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", confirm, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", confirm, true);
    };
  }, [dirty]);
}
