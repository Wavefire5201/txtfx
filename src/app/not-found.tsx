import Link from "next/link";

export default function NotFound() {
  return (
    <main className="app-fallback">
      <section className="app-fallback__panel">
        <p className="app-fallback__eyebrow">404</p>
        <h1>Page not found</h1>
        <p>The page you are looking for does not exist or has moved.</p>
        <Link href="/editor" className="app-fallback__button">
          Open Editor
        </Link>
      </section>
    </main>
  );
}
