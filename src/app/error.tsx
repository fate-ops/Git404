"use client";
export default function Failure({ reset }: { reset: () => void }) {
  return (
    <div className="empty">
      <h1>Git404 lost the thread.</h1>
      <button className="btn primary" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
