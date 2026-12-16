"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Copy, Download, Pencil, History, Trash2 } from "lucide-react";
import { download } from "@/lib/client";
import { language } from "@/lib/validation";
import { Button } from "./ui/button";
import { type View, crumbs } from "./repository";
import { bytes, copy, Empty, Modal, Pending, Report } from "./common";
import { CommitForm } from "./versions";
export function SafeMarkdown({
  text,
  posts,
}: {
  text: string;
  posts?: import("@/lib/types").Post[];
}) {
  if (text.length > 150000) return <pre className="overflow-auto">{text}</pre>;
  return (
    <div className="prose">
      <Markdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        components={{
          img: ({ alt }) => <span>[Image · {alt}]</span>,
          a: ({ href, children }) => (
            <a
              title={posts
                ?.find((p) => href === "#comment-" + p.id)
                ?.body.slice(0, 200)}
              rel="noopener noreferrer nofollow"
              href={href}
            >
              {children}
            </a>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
export function useFile(v: View, path: string) {
  const [state, set] = useState<{ text?: string; error?: string; blob?: Blob }>(
    {},
  );
  const { file } = v;
  const version = v.d.snapshot.id;
  useEffect(() => {
    if (!path) return;
    let live = true;
    file(path, version)
      .then(async (blob) => {
        const text = language(path) === "Image" ? "" : await blob.text();
        if (live) set({ blob, text });
      })
      .catch((e) => {
        if (live) set({ error: e.message });
      });
    return () => {
      live = false;
    };
    // A version and path identify immutable bytes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, path]);
  return state;
}
export function MarkdownFile({ view, path }: { view: View; path: string }) {
  const { text, error } = useFile(view, path);
  return text === undefined ? (
    <Pending error={error} />
  ) : (
    <div className="pad">
      <SafeMarkdown text={text} />
    </div>
  );
}
export function syntax(path: string) {
  const aliases: Record<string, string> = {
    "C++": "cpp",
    "C#": "csharp",
    Text: "plaintext",
    Image: "plaintext",
    Bash: "shell",
    HTML: "html",
  };
  return aliases[language(path)] || language(path).toLowerCase();
}
function Highlight({ text, path }: { text: string; path: string }) {
  const [html, set] = useState("");
  useEffect(() => {
    if (text.length > 150000) return;
    import("highlight.js").then(({ default: hl }) => {
      const lang = syntax(path) === "shell" ? "bash" : syntax(path);
      if (hl.getLanguage(lang))
        set(hl.highlight(text, { language: lang, ignoreIllegals: true }).value);
    });
  }, [text, path]);
  return (
    <div className="source">
      <pre aria-hidden>
        {text
          .split("\n")
          .map((_, i) => i + 1)
          .join("\n")}
      </pre>
      {html ? (
        <pre>
          <code dangerouslySetInnerHTML={{ __html: html }} />
        </pre>
      ) : (
        <pre>{text}</pre>
      )}
    </div>
  );
}
export function FileView(v: View) {
  const { path, d, url, head } = v;
  const f = d.files.find((f) => f.path === path);
  const { text, blob, error } = useFile(v, path);
  const [raw, setRaw] = useState(false),
    [history, toggle] = useState(false),
    [del, remove] = useState(false);
  const lang = language(path),
    image = lang === "Image";
  if (!f) return <Empty title="File unavailable" />;
  if (!blob || text === undefined) return <Pending error={error} />;
  return (
    <>
      {crumbs(v)}
      <div className="box">
        <div className="row wrap line">
          <small>
            {lang} · {bytes(f.bytes)}
          </small>
          <div className="row wrap actions">
            {!image && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setRaw(!raw)}
                >
                  {raw ? "Preview" : "Raw"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => copy(text)}>
                  <Copy />
                  Copy
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => download(blob, path.split("/").pop()!)}
            >
              <Download />
              Download
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => toggle(!history)}
            >
              <History />
              History
            </Button>
            {d.repo.owned && d.snapshot.id === head && (
              <>
                {!image && (
                  <Button size="sm" asChild>
                    <Link href={url("edit", path)}>
                      <Pencil />
                      Edit
                    </Link>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Delete file"
                  onClick={() => remove(true)}
                >
                  <Trash2 />
                </Button>
              </>
            )}
            <Report
              id={d.repo.id}
              kind="file"
              target={d.snapshot.id + "/" + path}
            />
          </div>
        </div>
        {history &&
          d.history
            .filter((h) => d.changes.includes(h.id))
            .map((h) => (
              <Link
                key={h.id}
                className="line row accent"
                href={url("commit", h.id)}
              >
                {h.message} · {h.id.slice(0, 8)}
              </Link>
            ))}
        {image ? (
          <p className="pad">Download this image to view it locally.</p>
        ) : raw ? (
          <pre className="pad overflow-auto">{text}</pre>
        ) : lang === "Markdown" ? (
          <div className="pad">
            <SafeMarkdown text={text} />
          </div>
        ) : (
          <Highlight path={path} text={text} />
        )}
      </div>
      {del && (
        <Modal title="Delete file?" close={() => remove(false)}>
          <p className="warning">
            Remove {path} from {v.branch}. Earlier versions will remain
            available.
          </p>
          <CommitForm
            view={v}
            message={"Delete " + path}
            build={async () => d.files.filter((x) => x !== f)}
          />
        </Modal>
      )}
    </>
  );
}
