import { z } from "zod";
export const limits = {
  file: 2 * 1024 ** 2,
  total: 20 * 1024 ** 2,
  count: 200,
  tags: 10,
  description: 500,
  comment: 5000,
};
export const colors: Record<string, string> = {
  TypeScript: "#398be0",
  JavaScript: "#f1e05a",
  Python: "#4389c8",
  Rust: "#dea584",
  Go: "#00add8",
  Java: "#b07219",
  C: "#888",
  "C++": "#f34b7d",
  "C#": "#46a637",
  HTML: "#e34c26",
  CSS: "#9868cf",
  SQL: "#e38c00",
  PHP: "#8289c4",
  Kotlin: "#a97bff",
  Lua: "#5252d6",
  JSON: "#a0a0a0",
  XML: "#ec7931",
  YAML: "#cb171e",
  Markdown: "#9fb9db",
  Bash: "#89e051",
  Text: "#a1a1aa",
  Other: "#91919c",
};
const extensions: Record<string, string> = {
  ts: "TypeScript",
  tsx: "TypeScript",
  js: "JavaScript",
  jsx: "JavaScript",
  mjs: "JavaScript",
  cjs: "JavaScript",
  py: "Python",
  java: "Java",
  c: "C",
  h: "C",
  cpp: "C++",
  hpp: "C++",
  cs: "C#",
  html: "HTML",
  htm: "HTML",
  css: "CSS",
  sql: "SQL",
  php: "PHP",
  go: "Go",
  rs: "Rust",
  kt: "Kotlin",
  lua: "Lua",
  json: "JSON",
  xml: "XML",
  yaml: "YAML",
  yml: "YAML",
  md: "Markdown",
  sh: "Bash",
  bash: "Bash",
  toml: "Text",
  txt: "Text",
  ini: "Text",
  csv: "Text",
  gitignore: "Text",
  gitkeep: "Text",
  conf: "Text",
  log: "Text",
  lock: "Text",
  vue: "HTML",
  scss: "CSS",
  webp: "Image",
  jpg: "Image",
  jpeg: "Image",
  png: "Image",
  gif: "Image",
};
export function language(path: string) {
  const ext = path.split(".").pop()!.toLowerCase();
  return Object.hasOwn(extensions, ext) ? extensions[ext] : "Text";
}
export const filePath = z
  .string()
  .min(1)
  .max(240)
  .refine(
    (path) =>
      path
        .split("/")
        .every(
          (part) =>
            /^[\p{L}\p{N}_.@ ()+-]+$/u.test(part) &&
            !/[. ]$/.test(part) &&
            !part.startsWith(" ") &&
            !/^\.(git|env)(\.|$)/i.test(part) &&
            !/^(\.git|\.env(\..*)?|con|prn|aux|nul|com\d|lpt\d)$/i.test(
              part.split(/(?<!^)\./)[0],
            ),
        ),
    "Use safe relative paths without secrets, reserved names or traversal.",
  )
  .refine(
    (path) =>
      /^(readme|makefile|license|dockerfile)$/i.test(path.split("/").pop()!) ||
      Object.hasOwn(extensions, path.split(".").pop()!.toLowerCase()),
    "Unsupported file type. Choose source code, text, PNG, JPEG, GIF or WebP.",
  );
export function validateBytes(path: string, data: Uint8Array) {
  filePath.parse(path);
  if (data.length > limits.file) throw new Error("File exceeds 2 MB.");
  const prefix = Array.from(data.slice(0, 12))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  if (language(path) === "Image") {
    const ok = /\.png$/i.test(path)
      ? prefix.startsWith("89504e470d0a1a0a")
      : /\.gif$/i.test(path)
        ? /^47494638(37|39)61/.test(prefix)
        : /\.webp$/i.test(path)
          ? /^52494646.{8}57454250/.test(prefix)
          : prefix.startsWith("ffd8ff");
    if (!ok) throw new Error("Image signature does not match its extension.");
  } else {
    if (
      data.some((b) => b === 0) ||
      /^(4d5a|504b0304|7f454c46|1f8b)/.test(prefix)
    )
      throw new Error("Binary files and archives are unsupported.");
    try {
      new TextDecoder("utf8", { fatal: true }).decode(data);
    } catch {
      throw new Error("Use UTF-8 text files.");
    }
  }
}
export const name = z
  .string()
  .trim()
  .min(1, "Enter a repository name.")
  .max(80)
  .regex(
    /^[\w-][\w.-]*$/,
    "Use letters, digits, underscores, dots and hyphens.",
  );
const author = z
  .string()
  .trim()
  .max(32)
  .regex(/^[^\p{Cc}\p{Cf}]*$/u, "Use a single-line display name.")
  .optional()
  .transform((v) => v || "Anonymous");
const id = z.number().int().positive().max(2147483647);
const branch = z.string().regex(/^[\w-][\w.-]{0,63}$/, "Invalid branch name.");
const message = z.string().trim().min(1).max(150);
const meta = {
  name,
  description: z.string().trim().max(limits.description),
  license: z.enum([
    "None",
    "MIT",
    "Apache-2.0",
    "GPL-3.0",
    "BSD-3-Clause",
    "Unlicense",
  ]),
  language: z.string().refine((v) => Object.hasOwn(colors, v)),
  tags: z
    .array(
      z
        .string()
        .regex(/^[a-z0-9][a-z0-9_.-]{0,29}$/, "Use short, lowercase tags."),
    )
    .max(limits.tags)
    .transform((tags) => [...new Set(tags)]),
};
const files = z
  .array(z.object({ path: filePath, hash: z.string().regex(/^[a-f0-9]{64}$/) }))
  .max(limits.count)
  .refine((list) => {
    const paths = new Set(list.map((f) => f.path.toLowerCase()));
    return (
      paths.size === list.length &&
      !list.some((f) =>
        f.path
          .toLowerCase()
          .split("/")
          .some((_, i, a) => paths.has(a.slice(0, i).join("/"))),
      )
    );
  }, "Duplicate or conflicting paths.");
const commit = { author, message, details: z.string().max(2000).default("") };
const reply = {
  id,
  author,
  body: z.string().trim().min(1).max(limits.comment),
};
export const categories = [
  "Spam",
  "Malware or suspicious files",
  "Personal information",
  "Harassment",
  "Illegal content",
  "Copyright concerns",
  "Other",
] as const;
export const action = z.discriminatedUnion("op", [
  z.object({ op: z.literal("create"), ...meta, ...commit, files }),
  z.object({ op: z.literal("settings"), id, ...meta }),
  z.object({ op: z.literal("delete"), id, confirm: name }),
  z.object({
    op: z.literal("commit"),
    id,
    branch,
    head: z.uuid(),
    ...commit,
    files,
  }),
  z.object({
    op: z.literal("restore"),
    id,
    branch,
    head: z.uuid(),
    snapshot: z.uuid(),
    ...commit,
  }),
  z.object({
    op: z.literal("branch"),
    id,
    branch,
    head: z.uuid(),
    newBranch: branch,
  }),
  z.object({
    op: z.literal("drop"),
    id,
    branch: branch.refine((b) => b !== "main", "The main branch is protected."),
    head: z.uuid(),
  }),
  z.object({ op: z.literal("fork"), id, name, author, branch, head: z.uuid() }),
  z.object({ op: z.literal("star"), id, value: z.boolean() }),
  z.object({ op: z.literal("discussion"), ...reply, title: message }),
  z.object({ op: z.literal("reply"), ...reply, thread: id }),
  z.object({ op: z.literal("removeComment"), id, comment: id }),
  z.object({ op: z.literal("replaceKey"), id, confirm: z.literal(true) }),
  z.object({
    op: z.literal("recover"),
    id,
    key: z.string().regex(/^[a-f0-9]{64}$/),
    confirm: z.literal(true),
  }),
  z.object({
    op: z.literal("report"),
    id,
    kind: z.enum(["repository", "file", "discussion", "comment"]),
    target: z.string().max(300),
    category: z.enum(categories),
    reason: z.string().max(1000),
  }),
]);
export const query = z.object({
  op: z.enum(["feed", "detail", "file", "random"]),
  id: id.optional(),
  q: z.string().max(100).default(""),
  scope: z.string().max(30).default(""),
  sort: z.string().max(30).default(""),
  period: z.enum(["day", "week", "month", "all"]).default("week"),
  tag: z.string().max(30).default(""),
  language: z.string().max(32).default(""),
  page: id.max(100000).default(1),
  branch: branch.default("main"),
  snapshot: z.uuid().optional(),
  thread: id.optional(),
  path: filePath.optional(),
});
export type Query = z.output<typeof query>;
export type Action = z.output<typeof action>;
