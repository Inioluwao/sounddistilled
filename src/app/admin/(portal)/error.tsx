"use client";

// Shown if an admin page fails to load, instead of a blank error screen.
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="card" role="alert">
      <h1>This page didn&apos;t load</h1>
      <p>Please try again. If it keeps happening, share this reference with your developer: {error.digest ?? "none"}.</p>
      <button type="button" className="btn btn-primary" onClick={() => reset()}>
        Try again
      </button>
    </section>
  );
}
