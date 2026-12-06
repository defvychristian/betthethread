/**
 * Browser Buffer polyfill — MUST load before any Solana / Anchor module.
 *
 * @pm-amm/sdk and @anchor-lang/core are CommonJS and touch `Buffer` at
 * import time. This module is imported first (via PolyfillLoader, rendered
 * at the top of the root layout) so `globalThis.Buffer` exists before the
 * SDK modules evaluate.
 */
import { Buffer } from "buffer";

if (typeof globalThis.Buffer === "undefined") {
  (globalThis as unknown as { Buffer: typeof Buffer }).Buffer = Buffer;
}

export { Buffer };
