import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-void px-6 py-24 text-center">
      <p className="font-mono text-label text-signal uppercase">404 · Off course</p>
      <h1 className="mt-4 font-display text-display text-white">
        Page not found.
      </h1>
      <p className="mt-4 max-w-[28rem] text-body text-regolith/70">
        The coordinates you requested do not match any route on this site.
      </p>
      <Link
        href="/"
        className="mt-8 rounded-[4px] bg-white px-5 py-3 font-mono text-label text-void uppercase transition-colors hover:bg-signal"
      >
        Return home →
      </Link>
    </main>
  );
}
