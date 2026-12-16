"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { KeyDialog, Modal, useTask, useDirty } from "./common";
import { Uploads } from "./uploads";
import type { Repo, Result } from "@/lib/types";
import { api, upload } from "@/lib/client";
import { action, colors, limits } from "@/lib/validation";
type Fields = {
  name: string;
  description: string;
  author: string;
  tags: string;
  language: string;
  license: string;
  readme: boolean;
  ignore: boolean;
  message: string;
};
export function RepoForm({ repo }: { repo?: Repo }) {
  const router = useRouter(),
    { busy, run } = useTask();
  const {
    register,
    handleSubmit,
    formState: { isDirty },
  } = useForm<Fields>({
    defaultValues: {
      name: repo?.name || "",
      description: repo?.description || "",
      tags: repo?.tags.join(", ") || "",
      language: repo?.language || "TypeScript",
      license: repo?.license || "None",
      message: "Initial commit",
      readme: true,
    },
  });
  const [files, set] = useState<File[]>([]),
    [result, show] = useState<Result>(),
    [replacing, setReplacing] = useState(false),
    [deleting, remove] = useState(false),
    [progress, step] = useState(0);
  useDirty(!result && (isDirty || !!files.length));
  const submit = handleSubmit((v) =>
    run(async () => {
      const values = {
        ...v,
        tags: v.tags
          .toLowerCase()
          .split(/[,\s]+/)
          .filter(Boolean),
        id: repo?.id,
      };
      const op = repo ? "settings" : "create";
      const check = action.safeParse({ ...values, op, files: [] });
      if (!check.success) throw new Error(check.error.issues[0].message);
      if (repo) {
        await api(op, values);
        toast.success("Settings saved.");
        router.push("/r/" + repo.id);
        return;
      }
      const batch = [...files];
      if (v.readme && !files.some((f) => f.name.toLowerCase() === "readme.md"))
        batch.push(
          new File(
            ["# " + v.name + "\n\n" + v.description + "\n"],
            "README.md",
          ),
        );
      if (v.ignore && !files.some((f) => f.name === ".gitignore"))
        batch.push(
          new File([".env*\nnode_modules/\n.next/\n.DS_Store\n"], ".gitignore"),
        );
      const paths = new Set(batch.map((f) => f.name.toLowerCase()));
      if (paths.size !== batch.length)
        throw new Error("Duplicate paths. Check the initial files.");
      step(0);
      show(await api(op, { ...values, files: await upload(batch, step) }));
    }),
  );
  return (
    <section className="narrow stack">
      <h1>{repo ? "Repository settings" : "Create repository"}</h1>
      <form className="box pad stack" onSubmit={submit}>
        <label>
          Repository name
          <input
            required
            maxLength={80}
            placeholder="my-project"
            {...register("name")}
          />
        </label>
        <label>
          Description <small>Optional</small>
          <textarea
            maxLength={limits.description}
            placeholder="What does this project do?"
            {...register("description")}
          />
        </label>
        {!repo && (
          <label>
            Display name <small>Optional · unverified</small>
            <input
              maxLength={32}
              placeholder="Anonymous"
              {...register("author")}
            />
          </label>
        )}
        <div className="split">
          <label>
            Primary language
            <select {...register("language")}>
              {Object.keys(colors).map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label>
            License
            <select {...register("license")}>
              {[
                "None",
                "MIT",
                "Apache-2.0",
                "GPL-3.0",
                "BSD-3-Clause",
                "Unlicense",
              ].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Tags <small>Up to 10, separated by commas</small>
          <input placeholder="cli, developer-tools" {...register("tags")} />
        </label>
        {!repo && (
          <>
            <h2>Initial files</h2>
            <Uploads files={files} set={set} />
            <label className="check">
              <input type="checkbox" {...register("readme")} />
              Initialize with README.md
            </label>
            <label className="check">
              <input type="checkbox" {...register("ignore")} />
              Initialize with .gitignore
            </label>
            <label>
              Initial commit message
              <input required maxLength={150} {...register("message")} />
            </label>
            <p className="notice">
              This repository and its history will be public. Remove passwords,
              API keys and other secrets before publishing.
            </p>
          </>
        )}
        <Button disabled={busy}>
          {busy
            ? "Saving · " + progress + " files uploaded"
            : repo
              ? "Save settings"
              : "Create repository"}
        </Button>
      </form>
      {repo && (
        <>
          <section className="box pad stack">
            <h2>Management key</h2>
            <p>
              Lost your key? This browser still manages the repository. You can
              replace the key without changing ownership or files.
            </p>
            <Button
              variant="outline"
              disabled={busy || isDirty}
              onClick={() => setReplacing(true)}
            >
              Replace management key
            </Button>
            {isDirty && (
              <small>Save your settings before replacing the key.</small>
            )}
          </section>
          {replacing && (
            <Modal
              title="Replace management key?"
              close={busy ? undefined : () => setReplacing(false)}
            >
              <p>
                The old key for #{repo.id} will stop working immediately. Save
                the new key when it appears. You can only see it once.
              </p>
              <div className="row wrap">
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => setReplacing(false)}
                >
                  Cancel
                </Button>
                <Button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const next = await api("replaceKey", {
                        id: repo.id,
                        confirm: true,
                      });
                      setReplacing(false);
                      show(next);
                    })
                  }
                >
                  {busy ? "Replacing…" : "Confirm replacement"}
                </Button>
              </div>
            </Modal>
          )}
          <Button variant="destructive" onClick={() => remove(true)}>
            Delete repository
          </Button>
          {deleting && (
            <Modal title="Delete repository?" close={() => remove(false)}>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const confirm = new FormData(e.currentTarget).get("confirm");
                  run(async () => {
                    await api("delete", { id: repo.id, confirm });
                    router.replace("/mine");
                  });
                }}
              >
                <label>
                  Type {repo.name} to permanently delete this repository. Forks
                  remain accessible.
                  <input name="confirm" required />
                </label>
                <Button variant="destructive" disabled={busy}>
                  Confirm deletion
                </Button>
              </form>
            </Modal>
          )}
        </>
      )}
      {result && <KeyDialog result={result} />}
    </section>
  );
}
