import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

export interface UnwasmPluginOptions {
  /**
   * Directly import the `.wasm` files instead of bundling as base64 string.
   *
   * @default false
   */
  esmImport?: boolean;

  /**
   * With `esmImport`, get the import path of a `.wasm` file from its absolute path.
   *
   * The path is used as is: the file is not emitted and nothing is rewritten at
   * bundle time, so it also works when no bundle is written (e.g. Vite dev). The
   * runtime has to resolve it to a `WebAssembly.Module`.
   *
   * Called more than once per file and has to return the same path each time. It
   * has to end with `.wasm` (and optionally a query), and be an absolute path or a
   * URL: bundlers may rewrite a relative one.
   *
   * @example (file) => pathToFileURL(file).href
   */
  esmImportPath?: (file: string) => string;

  /**
   * Avoid using top level await and always use a proxy.
   *
   * Useful for compatibility with environments that don't support top level await.
   *
   * @default false
   */
  lazy?: boolean;

  /**
   * Suppress all warnings from the plugin.
   *
   * @default false
   */
  silent?: boolean;

  /**
   * Compress `.wasm` files with gzip before encoding them as base64 strings.
   *
   * @default false
   */
  compress?: boolean;
}

export type WasmAsset = {
  id: string;
  name: string;
  source: Buffer;
  imports: Record<string, string[]>;
  exports: string[];
};

/** Without the `\0` prefix, which chunks can hold raw or escaped. */
export const UNWASM_EXTERNAL_MARKER = "unwasm:external:";
export const UNWASM_EXTERNAL_PREFIX = "\0" + UNWASM_EXTERNAL_MARKER;
export const UNWASM_EXTERNAL_RE = /(\0|\\0)unwasm:external:([^"']+)/gu;
export const WASM_ID_RE = /\.wasm(?:\?.*)?$/i;
export const UMWASM_HELPERS_ID = "\0unwasm:helpers";

/** The user defined import path of a `.wasm` module id, if any. */
export function getImportPath(id: string, opts: UnwasmPluginOptions): string | undefined {
  if (!opts.esmImport || !opts.esmImportPath) {
    return;
  }
  const path = opts.esmImportPath(id.split("?")[0]);
  // The plugin hooks are filtered by it
  if (!WASM_ID_RE.test(path)) {
    throw new TypeError(
      `[unwasm] \`esmImportPath\` has to return a path ending with \`.wasm\`, got ${JSON.stringify(path)}.`,
    );
  }
  return path;
}

export function sha1(source: Buffer) {
  return createHash("sha1").update(source).digest("hex").slice(0, 16);
}

export function escapeRegExp(string: string): string {
  return string.replace(/[-\\^$*+?.()|[\]{}]/g, String.raw`\$&`);
}

export function gzip(source: Buffer): Buffer {
  return gzipSync(source);
}
