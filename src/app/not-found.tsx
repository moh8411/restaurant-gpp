import Link from "next/link";

export default function NotFound() {
  return (
    <main className="unavailable-page">
      <div className="missing-code" aria-hidden="true">404</div>
      <h1>Page not found</h1>
      <p>Check the address or return to your workspace.</p>
      <Link href="/" className="work-button work-primary">Open workspace</Link>
    </main>
  );
}
