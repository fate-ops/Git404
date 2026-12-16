"use client";
import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Link2, Reply, Trash2 } from "lucide-react";
import { api } from "@/lib/client";
import { limits } from "@/lib/validation";
import { NameField, Report, copy, when, useTask, Empty, Modal } from "./common";
import { ThreadList } from "./feed";
import { SafeMarkdown } from "./viewer";
import { Button } from "./ui/button";
import type { View } from "./repository";
import type { Post } from "@/lib/types";
function Message({ post, posts }: { post: Post; posts: Post[] }) {
  // Turn references into local Markdown links. React renders all user text.
  const body = post.body.replace(/>>(\d+)\b/g, (s, n) =>
    posts.some((p) => String(p.id) === n)
      ? "[\\>\\>" + n + "](#comment-" + n + ")"
      : s,
  );
  return <SafeMarkdown text={body} posts={posts} />;
}
export function Discussions({ thread, ...v }: View & { thread?: number }) {
  const { repo, threads, posts } = v.d,
    id = repo.id,
    router = useRouter(),
    { busy, run } = useTask();
  const ref = useRef<HTMLTextAreaElement>(null),
    [remove, set] = useState<number>();
  const current = threads.find((t) => t.id === thread);
  useEffect(() => {
    if (location.hash.startsWith("#comment-"))
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [thread]);
  if (thread && !current) return <Empty title="Discussion unavailable" />;
  return (
    <>
      {current ? (
        <>
          <div className="row wrap">
            <h2>{current.title}</h2>
            <Report id={id} kind="discussion" target={String(thread)} />
          </div>
          {posts.map((p) => (
            <article
              className="box pad stack"
              key={p.id}
              id={"comment-" + p.id}
            >
              <div className="row wrap">
                <strong className="accent">{p.author}</strong>
                <small className="mono">No.{p.id}</small>
                <small>{when(p.created)}</small>
                <div className="row actions">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      const el = ref.current!;
                      el.value += ">>" + p.id + "\n";
                      el.focus();
                    }}
                  >
                    <Reply />
                    Reply
                  </Button>
                  <button
                    title="Copy comment link"
                    aria-label="Copy comment link"
                    onClick={() =>
                      copy(location.href.split("#")[0] + "#comment-" + p.id)
                    }
                  >
                    <Link2 />
                  </button>
                  <Report id={id} kind="comment" target={String(p.id)} />
                  {p.owned && (
                    <button
                      aria-label="Delete comment"
                      onClick={() => set(p.id)}
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              </div>
              <Message post={p} posts={posts} />
            </article>
          ))}
        </>
      ) : (
        <ThreadList threads={threads} />
      )}
      <form
        className="box pad stack"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget,
            values = Object.fromEntries(new FormData(form));
          run(async () => {
            const result = await api(thread ? "reply" : "discussion", {
              ...values,
              id,
              thread,
            });
            form.reset();
            if (thread) v.refresh();
            else
              router.push(
                v.url("discussions", "", { thread: String(result.thread) }),
              );
          });
        }}
      >
        <h2>{thread ? "Reply" : "Start a discussion"}</h2>
        {!thread && (
          <label>
            Title
            <input required name="title" maxLength={150} />
          </label>
        )}
        <NameField />
        <label>
          Message
          <textarea
            name="body"
            ref={ref}
            maxLength={limits.comment}
            placeholder="Write Markdown or quote a post with >>123"
            required
          />
        </label>
        <Button disabled={busy}>
          {thread ? "Post reply" : "Create discussion"}
        </Button>
      </form>
      {remove && (
        <Modal title="Delete this comment?" close={() => set(undefined)}>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("removeComment", { id, comment: remove });
                set(undefined);
                v.refresh();
              })
            }
          >
            Delete comment
          </Button>
        </Modal>
      )}
    </>
  );
}
