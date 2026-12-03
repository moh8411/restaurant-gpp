import Link from "next/link";

export default function NotFound() {
  return (
    <div className="unavailable-page">
      <h1>This page could not be found.</h1>
      <p>Check the address or return to your workspace.</p>
      <Link href="/" className="work-button work-primary">Open Workspace</Link>
    </div>
  );
}
