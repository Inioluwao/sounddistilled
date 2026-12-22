"use client";

import Link from "next/link";

// Shown if a shop page fails to load (for example, the database is briefly unreachable).
export default function StoreError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="store-message" role="alert">
      <h1>Something went wrong</h1>
      <p>This page didn&apos;t load. Please try again in a moment.</p>
      <p>
        <button type="button" className="btn btn-primary" onClick={() => reset()}>
          Try again
        </button>{" "}
        <Link href="/shop">Back to the shop</Link>
      </p>
    </section>
  );
}
