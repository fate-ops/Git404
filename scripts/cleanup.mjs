// Run manually with the same server secrets as production. Never log credentials.
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
if (!process.env.DATABASE_URL || !process.env.SUPABASE_SECRET_KEY)
  throw Error("Server credentials required");
const sql = postgres(process.env.DATABASE_URL, {
  ssl: {
    ca: readFileSync("supabase/prod-ca-2021.crt", "utf8"),
    rejectUnauthorized: true,
  },
  prepare: false,
  max: 1,
});
const storage = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
).storage.from("git404");
try {
  await sql.begin(async (tx) => {
    await tx`delete from git404.limits where expires<now()`;
    await tx`delete from git404.staging where expires<now()`;
    // Leaves first, retaining every parent reachable from a branch (including forks).
    while (
      (
        await tx`delete from git404.commits c where not exists(select from git404.branches where head=c.id)
 and not exists(select from git404.commits where parent=c.id) and c.created<now()-interval '24 hours'`
      ).count
    ) {}
  });
  let removed = 0;
  while (
    await sql.begin(async (tx) => {
      const batch =
        await tx`select hash from git404.objects o where created<now()-interval '24 hours'
 and not exists(select from git404.files where hash=o.hash)
 and not exists(select from git404.staging where hash=o.hash)
 limit 50 for update skip locked`;
      if (!batch.length) return false;
      const keys = batch.map((b) => b.hash);
      // Delete metadata under the same row locks. A racing foreign key aborts before storage deletion.
      await tx`delete from git404.objects where hash in ${tx(keys)}`;
      const { error } = await storage.remove(keys);
      if (error) throw Error("Storage removal failed");
      removed += keys.length;
      return true;
    })
  ) {}
  console.log("Removed", removed, "unreferenced objects");
} finally {
  await sql.end();
}
