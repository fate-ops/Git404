// Explicit opt-in sample repositories, restricted to the loopback demo.
const host = "http://127.0.0.1:3000";
if (!(await (await fetch(host)).text()).includes('data-demo="true"'))
  throw Error("Start npm run demo first");
let cookie = "";
async function call(body, path) {
  const res = await fetch(host + "/api" + (path ? "?upload=1" : ""), {
    method: "POST",
    headers: { "X-Git404": "1", cookie, ...(path ? { "X-Path": path } : {}) },
    body: path ? body : JSON.stringify(body),
  });
  if (!res.ok) throw Error("Local demo request failed: " + res.status);
  cookie = res.headers.get("set-cookie")?.split(";")[0] || cookie;
  return res.json();
}
const examples = [
  [
    "line-count",
    "Python",
    "Count lines across a folder of UTF-8 source files.",
    ["cli", "files"],
    "count.py",
    'from pathlib import Path\n\nfor path in Path(".").rglob("*.py"):\n    print(path, len(path.read_text(encoding="utf8").splitlines()))\n',
  ],
  [
    "hex-palette",
    "JavaScript",
    "Convert six-digit hex colors into RGB channels without dependencies.",
    ["colors", "utilities"],
    "rgb.js",
    'export function rgb(hex) {\n  if (!/^#[a-f0-9]{6}$/i.test(hex)) throw Error("Invalid color")\n  return hex.slice(1).match(/../g).map(x => parseInt(x, 16))\n}\n',
  ],
  [
    "tiny-router",
    "Go",
    "A minimal Go HTTP server with a plain text health endpoint.",
    ["http", "backend"],
    "main.go",
    'package main\nimport ("net/http"; "log")\nfunc main() {\n http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("ok")) })\n log.Fatal(http.ListenAndServe("127.0.0.1:8000", nil))\n}\n',
  ],
  [
    "slugify",
    "Rust",
    "Turn short ASCII titles into URL-friendly slugs.",
    ["strings", "utilities"],
    "lib.rs",
    'pub fn slug(s: &str) -> String {\n s.split(|c: char| !c.is_ascii_alphanumeric()).filter(|v| !v.is_empty()).collect::<Vec<_>>().join("-").to_ascii_lowercase()\n}\n',
  ],
  [
    "markdown-index",
    "Python",
    "Build a Markdown table of contents from a project folder.",
    ["markdown", "cli"],
    "index.py",
    'from pathlib import Path\nfrom urllib.parse import quote\n\nfor file in sorted(Path(".").rglob("*.md")):\n    print(f"- [{file.stem}]({quote(file.as_posix())})")\n',
  ],
  [
    "signal-kit",
    "TypeScript",
    "A tiny typed event emitter with unsubscribe support for browser projects.",
    ["events", "frontend", "utilities"],
    "signal.ts",
    "export function signal<T>() {\n  const listeners = new Set<(value: T) => void>()\n  return {\n    subscribe(fn: (v: T) => void) {\n      listeners.add(fn)\n      return () => listeners.delete(fn)\n    },\n    emit(value: T) { listeners.forEach(fn => fn(value)) }\n  }\n}\n",
  ],
];
for (const [name, language, description, tags, path, text] of examples) {
  if ((await call({ op: "feed", q: name })).repos.length) continue;
  const files = [];
  for (const [p, t] of [
    [path, text],
    [
      "README.md",
      "# " + name + "\n\n" + description + "\n\nLocal example for Git404.",
    ],
  ])
    files.push({ path: p, ...(await call(t, p)) });
  await call({
    op: "create",
    name,
    language,
    description,
    tags,
    license: "None",
    message: "Add example source and README",
    files,
  });
  console.log("Added local example", name);
}
