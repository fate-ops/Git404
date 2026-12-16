import { createClient } from "@supabase/supabase-js";
import type { Result } from "./types";
import { limits, validateBytes } from "./validation";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
let client: ReturnType<typeof createClient> | undefined;
let pending: Promise<string> | undefined;
async function session(write: boolean) {
  if (!url || !publishable || document.documentElement.dataset.demo === "true")
    return "";
  const auth = (client ??= createClient(url, publishable, {
    auth: { detectSessionInUrl: false },
  })).auth;
  const { data, error } = await auth.getSession();
  if (error) throw new Error("Could not access this browser session.");
  if (data.session) return data.session.access_token;
  if (!write) return "";
  return (pending ??= auth
    .signInAnonymously()
    .then(({ data, error }) => {
      if (error || !data.session)
        throw new Error(
          "Anonymous session could not start. Check the Supabase settings.",
        );
      return data.session.access_token;
    })
    .finally(() => {
      pending = undefined;
    }));
}
export async function api<T = Result>(
  op: string,
  params: object = {},
  file?: File,
): Promise<T> {
  const write = !["feed", "detail", "file", "random"].includes(op);
  const token = await session(write);
  const headers: Record<string, string> = {
    "Content-Type": file ? "application/octet-stream" : "application/json",
    "X-Git404": "1",
  };
  if (token) headers.Authorization = "Bearer " + token;
  if (file) headers["X-Path"] = encodeURIComponent(file.name);
  const response = await fetch("/api" + (file ? "?upload=1" : ""), {
    method: "POST",
    headers,
    body: file ?? JSON.stringify({ ...params, op }),
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error(
      (await response.json().catch(() => null))?.error ||
        "Request failed. Please retry.",
    );
  return op === "file" ? ((await response.blob()) as T) : response.json();
}
export async function upload(files: File[], progress: (n: number) => void) {
  if (
    files.length > limits.count ||
    files.reduce((a, f) => a + f.size, 0) > limits.total
  )
    throw new Error("Maximum 200 files and 20 MB per repository.");
  const result = [];
  for (const file of files) {
    if (file.size > limits.file) throw new Error(file.name + " exceeds 2 MB.");
    validateBytes(file.name, new Uint8Array(await file.arrayBuffer()));
    const { hash } = await api<{ hash: string }>("upload", {}, file);
    result.push({ hash, path: file.name });
    progress(result.length);
  }
  return result;
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
