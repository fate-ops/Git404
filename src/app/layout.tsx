import "./globals.css";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Toaster } from "sonner";
import { Header } from "@/components/header";
import Link from "next/link";
export const metadata = {
  title: { default: "Git404 — Identity Not Found", template: "%s · Git404" },
  description: "Share code. Fork anything. Stay anonymous.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      data-demo={
        process.env.NODE_ENV === "development" &&
        process.env.GIT404_DEMO === "true"
          ? "true"
          : undefined
      }
      lang="en"
      suppressHydrationWarning
      className={GeistSans.variable + " " + GeistMono.variable}
    >
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.theme==='light')document.documentElement.dataset.theme='light'}catch{}",
          }}
        />
        <Header />
        <main id="content">{children}</main>
        <footer className="row wrap">
          <strong>
            Git<span className="accent">404</span>
          </strong>
          <Link href="/about">About & privacy</Link>
          <Link href="/guidelines">Guidelines</Link>
          {process.env.NODE_ENV === "development" &&
            process.env.GIT404_DEMO === "true" && (
              <span className="push">Local demo</span>
            )}
        </footer>
        <Toaster theme="system" richColors closeButton />
      </body>
    </html>
  );
}
