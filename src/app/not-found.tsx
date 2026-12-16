import Link from "next/link";
export default function Missing() {
  return (
    <div className="empty">
      <i className="ghost" />
      <h1>404</h1>
      <h2>Even we couldn’t find this one.</h2>
      <Link href="/" className="btn primary">
        Return to Explore
      </Link>
    </div>
  );
}
