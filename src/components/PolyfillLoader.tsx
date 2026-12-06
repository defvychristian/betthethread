"use client";

/**
 * Renders nothing. Its only job is to make sure `src/polyfills.ts`
 * (Buffer) evaluates before any other client module in the bundle.
 * Rendered first inside the root layout.
 */
import "../polyfills";

export default function PolyfillLoader() {
  return null;
}
