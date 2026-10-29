import Link from "next/link";
import "@/styles/app.css";
import Logo from "@/components/brand/Logo";

export default function NotFound() {
  return (
    <main className="nf">
      <Logo href="/" />
      <p className="nf-code">404</p>
      <h1>This page could not be found.</h1>
      <p className="muted">The page you are looking for does not exist or has moved.</p>
      <Link href="/dashboard" className="btn btn-dark btn-lg">
        Back to the studio
      </Link>
    </main>
  );
}
