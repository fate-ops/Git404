"use client";
import { useRef, useState } from "react";
import { FilePlus2, FolderPlus, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Modal, bytes } from "./common";
import { filePath, limits } from "@/lib/validation";
export function Uploads({
  files,
  set,
}: {
  files: File[];
  set: (v: File[]) => void;
}) {
  const picker = useRef<HTMLInputElement>(null),
    folder = useRef<HTMLInputElement>(null);
  const [mode, change] = useState("");
  function add(items: File[]) {
    const next = [...files, ...items];
    if (
      next.length > limits.count ||
      next.reduce((a, f) => a + f.size, 0) > limits.total
    )
      return toast.error("Limit of 200 files or 20 MB exceeded.");
    if (new Set(next.map((f) => f.name.toLowerCase())).size !== next.length)
      return toast.error("Remove duplicate paths first.");
    for (const f of items) {
      const result = filePath.safeParse(f.name);
      if (!result.success)
        return toast.error(f.name + " — " + result.error.issues[0].message);
      if (f.size > limits.file) return toast.error(f.name + " exceeds 2 MB.");
    }
    set(next);
    change("");
  }
  return (
    <div>
      <div
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add([...e.dataTransfer.files]);
        }}
      >
        <p>Drop files here or choose files below</p>
        <small>2 MB per file · 20 MB total · 200 files</small>
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            add(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />
        <input
          ref={folder}
          type="file"
          multiple
          hidden
          {...{ webkitdirectory: "" }}
          onChange={(e) => {
            add(
              Array.from(
                e.target.files || [],
                (f) => new File([f], f.webkitRelativePath || f.name),
              ),
            );
            e.target.value = "";
          }}
        />
        <div className="row wrap">
          {["Files", "Folder", "New file", "New folder"].map((label, i) => (
            <Button
              type="button"
              variant="outline"
              key={label}
              onClick={() =>
                i === 0
                  ? picker.current?.click()
                  : i === 1
                    ? folder.current?.click()
                    : change(label)
              }
            >
              {i < 2 ? <Upload /> : i === 2 ? <FilePlus2 /> : <FolderPlus />}
              {label}
            </Button>
          ))}
        </div>
      </div>
      {files.map((f) => (
        <div className="row line" key={f.name}>
          {f.name}
          <small className="push">{bytes(f.size)}</small>
          <button
            type="button"
            aria-label={"Remove " + f.name}
            onClick={() => set(files.filter((x) => x !== f))}
          >
            <X />
          </button>
        </div>
      ))}
      {mode && (
        <Modal title={mode} close={() => change("")}>
          <label>
            Relative path
            <input
              id="manualPath"
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
              placeholder={mode === "New file" ? "src/main.ts" : "src"}
            />
          </label>
          {mode === "New file" ? (
            <label>
              Contents
              <textarea id="manualText" className="mono" />
            </label>
          ) : (
            <small>Empty folders are tracked with a .gitkeep file.</small>
          )}
          <Button
            type="button"
            onClick={() =>
              add([
                new File(
                  [
                    document.querySelector<HTMLTextAreaElement>("#manualText")
                      ?.value || "",
                  ],
                  document.querySelector<HTMLInputElement>("#manualPath")!
                    .value + (mode === "New file" ? "" : "/.gitkeep"),
                ),
              ])
            }
          >
            Add
          </Button>
        </Modal>
      )}
    </div>
  );
}
