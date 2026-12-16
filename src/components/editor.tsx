"use client";
import Monaco, { loader } from "@monaco-editor/react";
import { Maximize, Minimize, WrapText } from "lucide-react";
import { useState } from "react";
import { type View } from "./repository";
import { syntax, useFile } from "./viewer";
import { Pending, Empty, useDirty } from "./common";
import { Uploads } from "./uploads";
import { Button } from "./ui/button";
import { upload } from "@/lib/client";
import { filePath, language } from "@/lib/validation";
import { CommitForm, Diff } from "./versions";
loader.config({ paths: { vs: "/monaco/vs" } });
export default function Editor(v: View) {
  const edit = v.tab === "edit",
    multi = v.tab === "upload",
    prefix = !edit && v.path ? v.path + "/" : "";
  const { text, error } = useFile(v, edit ? v.path : "");
  const [name, setName] = useState(edit ? v.path : prefix),
    [value, set] = useState<string>();
  const [full, expand] = useState(false),
    [wrap, toggle] = useState(true);
  const [files, choose] = useState<File[]>([]),
    [done, finish] = useState(false);
  const body = value ?? text ?? "";
  useDirty(
    !done &&
      (!!files.length ||
        value !== undefined ||
        name !== (edit ? v.path : prefix)),
  );
  if (
    edit &&
    (!v.d.files.some((f) => f.path === v.path) || language(v.path) === "Image")
  )
    return <Empty title="This file cannot be edited as text." />;
  if (edit && text === undefined) return <Pending error={error} />;
  const build = async (progress: (n: number) => void) => {
    if (!multi && !filePath.safeParse(name).success)
      throw new Error("Enter a valid source file path.");
    const batch = multi
      ? files.map((f) => new File([f], prefix + f.name))
      : [new File([body], name)];
    if (!batch.length) throw new Error("Choose files first.");
    const old = v.d.files.filter((f) => !edit || f.path !== v.path);
    if (batch.some((f) => old.some((o) => o.path === f.name)))
      throw new Error("File already exists. Open it to edit instead.");
    if (edit && body === text && v.path === name)
      throw new Error("No changes to commit.");
    return [...old, ...(await upload(batch, progress))];
  };
  return (
    <div className="stack">
      <h2>{edit ? "Edit file" : multi ? "Upload files" : "Add file"}</h2>
      {multi ? (
        <>
          <p>Adding to /{prefix}</p>
          <Uploads files={files} set={choose} />
        </>
      ) : (
        <>
          <div className={full ? "fullscreen stack" : "stack"}>
            <div className="row">
              <input
                className="pathInput mono"
                aria-label="File path"
                placeholder="src/main.ts"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Button
                variant="outline"
                aria-label="Word wrap"
                aria-pressed={wrap}
                onClick={() => toggle(!wrap)}
              >
                <WrapText />
              </Button>
              <Button
                variant="outline"
                aria-label="Fullscreen"
                onClick={() => expand(!full)}
              >
                {full ? <Minimize /> : <Maximize />}
              </Button>
            </div>
            <Monaco
              height={full ? "calc(100dvh - 95px)" : "55vh"}
              language={syntax(name)}
              theme={
                document.documentElement.dataset.theme === "light"
                  ? "vs"
                  : "vs-dark"
              }
              value={body}
              onChange={(v) => set(v ?? "")}
              options={{
                automaticLayout: true,
                autoIndent: "full",
                wordWrap: wrap ? "on" : "off",
                minimap: { enabled: false },
                fontSize: 14,
                padding: { top: 12 },
                scrollBeyondLastLine: false,
                matchBrackets: "always",
              }}
            />
          </div>
          <details className="box pad">
            <summary>
              Preview changes · {edit && name !== v.path ? v.path + " → " : ""}
              {name}
            </summary>
            <Diff before={text || ""} after={body} />
          </details>
        </>
      )}
      <CommitForm
        view={v}
        message={
          edit ? "Update " + v.path : multi ? "Upload files" : "Add file"
        }
        build={build}
        onDone={() => finish(true)}
      />
    </div>
  );
}
