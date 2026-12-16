import Link from "next/link";
export function Info({ guidelines }: { guidelines: boolean }) {
  return (
    <article className="narrow prose stack box pad">
      {guidelines ? (
        <>
          <h1>Community guidelines</h1>
          <h2>Publish responsibly</h2>
          <p>
            Share only code you have permission to distribute. Respect licences
            and attribution. Never upload secrets, malware, personal information
            or illegal material.
          </p>
          <h2>Keep discussions useful</h2>
          <p>
            Critique the code. Avoid harassment, impersonation and spam. Display
            names are unverified and can be reused by anyone.
          </p>
          <h2>Flag unsafe content</h2>
          <p>
            Use the flag next to a repository, file, thread or comment. Include
            details that help a moderator review it. Treat downloads as
            untrusted and inspect them before use.
          </p>
        </>
      ) : (
        <>
          <h1>About Git404</h1>
          <p>Share code. Fork anything. Stay anonymous.</p>
          <p>
            Git404 hosts public code without registration. Each commit records
            an immutable snapshot. Version IDs belong to Git404. Download a ZIP
            to work locally.
          </p>
          <h2>Privacy and ownership</h2>
          <p>
            Browsing needs no account. Your first write starts an anonymous
            session. Supabase stores a session in your browser. Keep your
            management key private. Losing it and your session can permanently
            remove management access.
          </p>
          <p>
            Names, discussions, uploaded code and historical versions are
            public. Copies may survive in forks or downloads. Providers can
            process network identifiers and logs. Abuse controls store hashed
            rate-limit identifiers. Absolute anonymity is not guaranteed.
          </p>
        </>
      )}
      <Link className="accent" href={guidelines ? "/about" : "/guidelines"}>
        {guidelines ? "About & privacy" : "Community guidelines"}
      </Link>
    </article>
  );
}
