"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Compass,
  TrendingUp,
  MessagesSquare,
  Shuffle,
  Plus,
  BookMarked,
  Star,
  Sun,
  Moon,
  Menu,
  Search,
  ChevronDown,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Button } from "./ui/button";
import { api } from "@/lib/client";
import type { Repo } from "@/lib/types";
const links = [
  ["/", "Explore", Compass],
  ["/trending", "Trending", TrendingUp],
  ["/discussions", "Discussions", MessagesSquare],
  ["/random", "Random", Shuffle],
] as const;
export function Brand() {
  return (
    <Link href="/" className="brand row">
      <i className="ghost" />
      Git<span className="accent">404</span>
    </Link>
  );
}
export function Header() {
  const path = usePathname(),
    router = useRouter(),
    input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(""),
    [results, setResults] = useState<Repo[]>([]),
    [open, setOpen] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === "Escape") {
        setOpen(false);
        menu.current?.removeAttribute("open");
        input.current?.blur();
      }
    }
    function close(e: MouseEvent) {
      if (!(e.target as Element).closest("summary"))
        menu.current?.removeAttribute("open");
    }
    document.addEventListener("keydown", key);
    document.addEventListener("click", close);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("click", close);
    };
  }, []);
  useEffect(() => {
    if (!q || !open) return;
    let live = true;
    const timer = setTimeout(
      () =>
        api<{ repos: Repo[] }>("feed", { q })
          .then((x) => {
            if (live) setResults(x.repos.slice(0, 4));
          })
          .catch(() => {}),
      260,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q, open]);
  function toggle() {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    localStorage.theme = root.dataset.theme;
  }
  const navigation = links.map(([href, label, Icon]) => (
    <Link
      prefetch={false}
      key={href}
      href={href}
      aria-current={path === href ? "page" : undefined}
    >
      <Icon />
      {label}
    </Link>
  ));
  return (
    <header>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <div className="nav row">
        <Brand />
        <nav className="row">{navigation}</nav>
        <form
          className="search row"
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
            input.current?.blur();
            router.push("/search?q=" + encodeURIComponent(q));
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
          }}
        >
          <Search />
          <input
            ref={input}
            aria-label="Search repositories"
            placeholder="Search repositories..."
            value={q}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            maxLength={100}
          />
          <kbd>Ctrl K</kbd>
          {open && q && (
            <div className="popover">
              {results.map((r) => (
                <Link
                  key={r.id}
                  href={"/r/" + r.id}
                  onClick={() => setOpen(false)}
                >
                  #{r.id} / {r.name}
                </Link>
              ))}
              <button>Search for “{q}”</button>
            </div>
          )}
        </form>
        <Button asChild>
          <Link href="/new" aria-label="Create repository">
            <Plus />
            <span className="createLabel">
              Create<span className="wide"> repository</span>
            </span>
          </Link>
        </Button>
        <Link
          className="quick"
          href="/mine"
          aria-label="My repositories"
          title="My repositories"
        >
          <BookMarked />
        </Link>
        <Link
          className="quick"
          href="/starred"
          aria-label="Starred"
          title="Starred"
        >
          <Star />
        </Link>
        <button
          className="quick"
          onClick={toggle}
          aria-label="Toggle theme"
          title="Toggle theme"
        >
          <Sun className="sun" />
          <Moon className="moon" />
        </button>
        <details ref={menu}>
          <summary
            className="row"
            aria-label="Anonymous session menu"
            title="Anonymous session"
          >
            <i className="ghost avatar" />
            <ChevronDown className="down" />
            <Menu className="hamburger" />
          </summary>
          <div className="popover">
            <strong>Anonymous session</strong>
            <small>
              Access stays in this browser. Save your management keys.
            </small>
            <div className="mobileNav">{navigation}</div>
            <Link href="/mine">
              <BookMarked />
              My repositories
            </Link>
            <Link href="/starred">
              <Star />
              Starred
            </Link>
            <button onClick={toggle}>
              <Sun />
              Toggle theme
            </button>
            <Link href="/about">About Git404</Link>
            <Link href="/guidelines">Community guidelines</Link>
          </div>
        </details>
      </div>
    </header>
  );
}
