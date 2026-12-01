import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center bg-[var(--bg-page)] text-white">
      <div className="bg-[var(--bg-panel)] border border-white/15 p-8 max-w-md space-y-4">
        <div className="text-4xl font-extrabold text-[var(--accent)]">404</div>
        <h1 className="text-xl font-bold text-white">Page Not Found</h1>
        <p className="text-xs text-[var(--text-muted)]">
          The page or product you requested could not be found.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            href="/"
            className="px-4 py-2 bg-[var(--accent)] text-white text-xs font-bold rounded-xs"
          >
            Return Home
          </Link>
          <Link
            href="/all-products"
            className="px-4 py-2 bg-[var(--bg-card)] text-white text-xs font-bold rounded-xs"
          >
            Browse Catalog
          </Link>
        </div>
      </div>
    </div>
  );
}
