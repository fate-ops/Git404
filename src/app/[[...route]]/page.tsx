import { notFound } from "next/navigation";
import { Dashboard, Random } from "@/components/feed";
import { Repository } from "@/components/repository";
import { RepoForm } from "@/components/repo-form";
import { Info } from "@/components/info";
export default async function Page({
  params,
  searchParams,
}: PageProps<"/[[...route]]">) {
  const [root = "explore", number, tab = "code", ...rest] =
    (await params).route || [];
  const p = Object.fromEntries(
    Object.entries(await searchParams).filter(
      (e): e is [string, string] => typeof e[1] === "string",
    ),
  );
  if (
    root === "r" &&
    /^\d+$/.test(number) &&
    [
      "code",
      "commits",
      "commit",
      "tree",
      "blob",
      "branches",
      "settings",
      "discussions",
      "edit",
      "upload",
      "add",
    ].includes(tab)
  ) {
    const path = rest.join("/");
    return (
      <Repository
        key={[number, tab, path, p.branch, p.snapshot, p.thread].join(":")}
        id={Number(number)}
        tab={tab}
        path={path}
        p={p}
      />
    );
  }
  if (number) notFound();
  if (root === "new") return <RepoForm />;
  if (root === "random") return <Random />;
  if (["about", "guidelines"].includes(root))
    return <Info guidelines={root === "guidelines"} />;
  if (
    [
      "explore",
      "mine",
      "starred",
      "discussions",
      "trending",
      "search",
    ].includes(root)
  )
    return <Dashboard key={root + JSON.stringify(p)} scope={root} p={p} />;
  notFound();
}
