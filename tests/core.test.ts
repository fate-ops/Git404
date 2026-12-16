import { beforeAll, expect, test } from "vitest";
import { randomUUID } from "node:crypto";
import { localDB, type DB } from "../src/services/db";
import { write } from "../src/services/write";
import { read } from "../src/services/read";
import { stage, throttle } from "../src/services/storage";
import {
  action,
  query,
  limits,
  validateBytes,
  filePath,
} from "../src/lib/validation";
import type { Detail, Feed } from "../src/lib/types";
const a = randomUUID(),
  b = randomUUID();
let db: DB;
beforeAll(async () => {
  db = await localDB();
  await db.transaction((q) =>
    q("insert into auth.users values ($1),($2)", [a, b]),
  );
}, 30000);
const save = (actor: string, x: object) => write(db, actor, action.parse(x));
const detail = (id: number, x: object = {}, actor = a) =>
  read(db, actor, query.parse({ op: "detail", id, ...x })) as Promise<Detail>;
const feed = (x: object = {}, actor = a) =>
  read(db, actor, query.parse({ op: "feed", ...x })) as Promise<Feed>;
const meta = {
  name: "example",
  language: "TypeScript",
  license: "MIT",
  tags: ["test"],
  description: "Small demo",
};
const create = {
  ...meta,
  op: "create",
  author: "same",
  message: "Initial commit",
  files: [],
};
test("only the current owner can replace a lost key after confirmation", async () => {
  const { id, key } = await save(a, { ...create, name: "lost-key" });
  const replace = { op: "replaceKey", id, confirm: true };
  expect(action.safeParse({ ...replace, confirm: false }).success).toBe(false);
  await expect(save(b, replace)).rejects.toThrow("Management access required");
  const before = await detail(id);
  const next = await save(a, replace);
  expect(next.key).toMatch(/^[a-f0-9]{64}$/);
  expect(await detail(id)).toEqual(before);
  const recovery = { op: "recover", id, key, confirm: true };
  await expect(save(b, recovery)).rejects.toThrow("Invalid management key");
  await save(b, { ...recovery, key: next.key });
  await expect(save(a, replace)).rejects.toThrow("Management access required");
  await save(b, { op: "delete", id, confirm: "lost-key" });
});
test("duplicate names, permissions, settings, search, stars and deletion", async () => {
  const { id } = await save(a, create);
  await save(b, create);
  expect((await feed({ q: "example" })).repos).toHaveLength(2);
  expect((await detail(id, {}, b)).repo.owned).toBe(false);
  const edit = { ...meta, id, op: "settings", name: "unique-title" };
  await expect(save(b, edit)).rejects.toThrow("Management");
  await save(a, edit);
  expect((await feed({ q: "unique-title", tag: "test" })).repos[0].id).toBe(id);
  for (const value of [true, true]) await save(b, { id, op: "star", value });
  expect((await detail(id)).repo.stars).toBe(1);
  expect((await feed({ scope: "starred" }, b)).repos[0].id).toBe(id);
  await save(b, { id, op: "star", value: false });
  expect((await detail(id)).repo.stars).toBe(0);
  await save(a, { id, op: "delete", confirm: edit.name });
  await expect(detail(id)).rejects.toThrow("unavailable");
});
test("upload, edit, conflict, history, restore, branch, delete file, fork independence", async () => {
  const path = "src/app.ts",
    file = async (v: string) => ({
      path,
      ...(await stage(db, a, path, Buffer.from(v))),
    });
  const first = await file("const n=1");
  await expect(save(b, { ...create, files: [first] })).rejects.toThrow(
    "Upload missing",
  );
  const { id } = await save(a, { ...create, files: [first] });
  const initial = (await detail(id)).snapshot.id;
  const edit = {
    op: "commit",
    branch: "main",
    head: initial,
    id,
    message: "edit",
    files: [await file("const n=2")],
  };
  await save(a, edit);
  await expect(save(a, edit)).rejects.toThrow("Branch changed");
  const latest = await detail(id);
  expect(latest.history).toHaveLength(2);
  expect((await detail(id, { snapshot: initial })).files[0].hash).toBe(
    first.hash,
  );
  const head = latest.snapshot.id;
  await save(a, { ...edit, op: "branch", head, newBranch: "draft" });
  await save(a, { ...edit, head, branch: "draft", files: [] });
  const draft = await detail(id, { branch: "draft" });
  expect(draft.files).toHaveLength(0);
  await save(a, { op: "drop", branch: "draft", head: draft.snapshot.id, id });
  expect((await detail(id)).files).toHaveLength(1);
  await save(a, { ...edit, head, op: "restore", snapshot: initial });
  const restored = await detail(id);
  expect(restored.files[0].hash).toBe(first.hash);
  const fork = await save(b, {
    ...edit,
    op: "fork",
    head: restored.snapshot.id,
    name: "copy",
  });
  await save(a, { id, op: "delete", confirm: meta.name });
  expect((await detail(fork.id, {}, b)).history).toHaveLength(3);
  expect(
    (
      await read(db, null, query.parse({ id: fork.id, op: "file", path }))
    )?.toString(),
  ).toBe("const n=1");
});
test("threads, ownership, recovery rotation and rate limiting", async () => {
  const { id, key } = await save(a, create);
  const { thread } = await save(b, {
    op: "discussion",
    id,
    title: "question",
    body: "hello",
  });
  const post = (await detail(id, { thread })).posts[0];
  await save(a, { op: "reply", id, thread, body: ">>" + post.id });
  expect((await detail(id, { thread })).posts).toHaveLength(2);
  await expect(
    save(a, { op: "removeComment", id, comment: post.id }),
  ).rejects.toThrow();
  await save(b, { op: "removeComment", id, comment: post.id });
  const recover = { op: "recover", id, key, confirm: true };
  expect((await save(b, recover)).key).not.toBe(key);
  await expect(save(a, recover)).rejects.toThrow("Invalid");
  expect((await detail(id)).repo.owned).toBe(false);
  await throttle(db, "attempt", 1);
  await expect(throttle(db, "attempt", 1)).rejects.toThrow("Too many");
});
test("moderation and database role isolation", async () => {
  const { id } = await save(a, create);
  const x = {
    id,
    op: "report",
    kind: "repository",
    category: "Spam",
    target: "",
    reason: "Repeated content",
  };
  await save(b, x);
  await save(b, x);
  const reports = await db.transaction((q) =>
    q("select id from reports where repo=$1", [id]),
  );
  expect(reports).toHaveLength(1);
  await expect(
    db.transaction(async (q) => {
      await q("set local role authenticated");
      await q("select * from git404.recovery_keys");
    }),
  ).rejects.toThrow();
  await db.transaction((q) =>
    q("select git404.moderate($1,'hide')", [reports[0].id]),
  );
  await expect(detail(id)).rejects.toThrow("unavailable");
  expect(
    await db.transaction((q) =>
      q("select action from moderation_actions where report=$1", [
        reports[0].id,
      ]),
    ),
  ).toEqual([{ action: "hide" }]);
});
test("the last writer must have the current head and the correct session", async () => {
  const { id } = await save(a, create);
  const head = (await detail(id)).snapshot.id;
  const change = {
    id,
    head,
    branch: "main",
    op: "commit",
    author: "same",
    message: "write",
    files: [],
  };
  await expect(save(b, change)).rejects.toThrow("Management");
  const results = await Promise.allSettled([save(a, change), save(a, change)]);
  expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
});
test("form, protected branch, traversal, binaries and upload limits", () => {
  for (const path of [
    "../foo.ts",
    "src/.git/a.ts",
    "/x.ts",
    "a.exe",
    "a.zip",
    ".env.local",
    "a\\b.md",
  ])
    expect(filePath.safeParse(path).success).toBe(false);
  for (const path of [".gitkeep", ".gitignore", "src/file.ts", "LICENSE"])
    expect(filePath.safeParse(path).success).toBe(true);
  expect(() =>
    validateBytes("a.txt", new Uint8Array(limits.file + 1)),
  ).toThrow();
  expect(() => validateBytes("a.md", new Uint8Array([0]))).toThrow();
  expect(action.safeParse({ ...create, author: "z".repeat(33) }).success).toBe(
    false,
  );
  expect(
    action.safeParse({ op: "drop", branch: "main", head: randomUUID(), id: 1 })
      .success,
  ).toBe(false);
});
