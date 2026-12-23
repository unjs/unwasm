import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { basename } from "node:path";
import MagicString from "magic-string";
import { parseWasm } from "../tools";
import type { RawSourceMap, RenderedChunk, ResolvedId, UnwasmPlugin } from "./types";
import { getWasmESMBinding, getWasmModuleBinding } from "./runtime/binding";
import { getPluginUtils } from "./runtime/utils";
import {
  escapeRegExp,
  getImportPath,
  sha1,
  UMWASM_HELPERS_ID,
  UNWASM_EXTERNAL_MARKER,
  UNWASM_EXTERNAL_PREFIX,
  UNWASM_EXTERNAL_RE,
  UnwasmPluginOptions,
  WASM_ID_RE,
  WasmAsset,
} from "./shared";

export type { UnwasmPluginOptions } from "./shared";
export type * from "./types";

export function unwasm(opts: UnwasmPluginOptions): UnwasmPlugin {
  const assets: Record<string, WasmAsset> = Object.create(null);

  type ParseCacheEntry = Pick<WasmAsset, "imports" | "exports">;
  const _parseCache: Record<string, ParseCacheEntry> = Object.create(null);
  function parse(name: string, source: Buffer) {
    if (_parseCache[name]) {
      return _parseCache[name];
    }
    const imports: Record<string, string[]> = Object.create(null);
    const exports: string[] = [];

    // Let the caller handle a failure: an empty interface is indistinguishable
    // from a module that genuinely has none, and binding to it would emit an
    // instantiation that cannot succeed. Nothing is cached in that case, so a
    // later parse of the same asset is not answered from a failed one.
    const parsed = parseWasm(source, { name });
    for (const mod of parsed.modules) {
      exports.push(...mod.exports.map((e) => e.name));
      for (const imp of mod.imports) {
        if (!imports[imp.module]) {
          imports[imp.module] = [];
        }
        imports[imp.module].push(imp.name);
      }
    }

    _parseCache[name] = {
      imports,
      exports,
    };
    return _parseCache[name];
  }

  // Only the generated bindings import from a `.wasm` module
  const isImportPath = (id: string, importer: string | undefined) =>
    !!importer && WASM_ID_RE.test(importer) && id === getImportPath(importer, opts);

  const plugin: UnwasmPlugin = {
    name: "unwasm",
    options() {
      // Rollup >= 5 never matches ids containing `\0` against `filter.id`, which
      // would skip our virtual modules. Handlers check the id themselves, so drop
      // the filters there and keep them for hosts that match natively (Rolldown).
      const { rollupVersion, rolldownVersion } = this.meta;
      if (!rolldownVersion && Number.parseInt(rollupVersion) >= 5) {
        delete (plugin.resolveId as { filter?: unknown }).filter;
        delete (plugin.load as { filter?: unknown }).filter;
      }
    },
    resolveId: {
      order: "pre",
      filter: {
        id: [
          new RegExp("^" + escapeRegExp(UMWASM_HELPERS_ID) + "$"),
          new RegExp("^" + UNWASM_EXTERNAL_PREFIX),
          WASM_ID_RE,
        ],
      },
      // Hooks are kept sync so they can run inside sync loader hooks
      // (e.g. env-runner's self runner, using `module.registerHooks`).
      handler(id, importer) {
        if (id === UMWASM_HELPERS_ID) {
          return id;
        }
        if (id.startsWith(UNWASM_EXTERNAL_PREFIX) || isImportPath(id, importer)) {
          return {
            id,
            external: true,
          };
        }
        // Force .wasm imports as bundled (no-external)
        if (WASM_ID_RE.test(id)) {
          const onResolved = (resolved: ResolvedId | null | undefined) => {
            if (!resolved?.id) {
              return resolved;
            }
            let resolvedId = resolved.id;
            if (resolvedId.startsWith("file://")) {
              resolvedId = fileURLToPath(resolvedId);
            }
            return {
              ...resolved,
              id: resolvedId,
              external: false,
              moduleSideEffects: false,
              resolvedBy: "unwasm",
              meta: {
                ...resolved.meta,
                unwasm: { resolved },
              },
            };
          };
          // Only await when the host returns a Promise
          const resolved = this.resolve(id, importer);
          return resolved instanceof Promise ? resolved.then(onResolved) : onResolved(resolved);
        }
      },
    },
    load: {
      order: "pre",
      filter: {
        id: [new RegExp("^" + escapeRegExp(UMWASM_HELPERS_ID) + "$"), WASM_ID_RE],
      },
      handler(id) {
        if (id === UMWASM_HELPERS_ID) {
          return getPluginUtils();
        }

        if (!WASM_ID_RE.test(id)) {
          return;
        }

        const idPath = id.split("?")[0];
        if (!existsSync(idPath)) {
          return;
        }

        this.addWatchFile(idPath);

        const buff = readFileSync(idPath);
        return buff.toString("binary");
      },
    },
    transform: {
      order: "pre",
      filter: { id: WASM_ID_RE },
      handler(code, id) {
        const buff = Buffer.from(code, "binary");

        let isModule = id.endsWith("?module");

        const name = `wasm/${basename(id.split("?")[0], ".wasm")}-${sha1(buff)}.wasm`;

        let parsed: ReturnType<typeof parse> = {
          imports: {},
          exports: ["default"],
        };

        if (!isModule) {
          try {
            parsed = parse(name, buff);
          } catch (error) {
            if (!opts.silent) {
              this.warn({
                id,
                cause: error as Error,
                message: "Failed to parse the WebAssembly module; falling back to module mode.",
              });
            }
            isModule = true;
          }
        }

        const asset = (assets[name] = <WasmAsset>{
          name,
          id,
          source: buff,
          imports: parsed.imports,
          exports: parsed.exports,
        });

        let _code: string;
        if (isModule) {
          _code = getWasmModuleBinding(asset, opts);
        } else {
          try {
            _code = getWasmESMBinding(asset, opts);
          } catch (error) {
            if (!opts.silent) {
              this.warn({
                id,
                cause: error as Error,
                message:
                  "Failed to load the WebAssembly module; falling back to module mode: " +
                  (error as Error).message,
              });
            }
            _code = getWasmModuleBinding(asset, opts);
          }
        }

        return {
          code: _code,
          map: { mappings: "" },
        };
      },
    },
  };

  // Only `esmImport` without `esmImportPath` emits `.wasm` assets and external ids to rewrite. Bundlers
  // pay for each registered output hook, even when it returns at once.
  if (opts.esmImport && !opts.esmImportPath) {
    plugin.generateBundle = function () {
      for (const asset of Object.values(assets)) {
        this.emitFile({
          type: "asset",
          source: asset.source,
          fileName: asset.name,
        });
      }
    };
    plugin.renderChunk = {
      // Native filter in Rolldown. Rollup ignores it and calls the handler for every chunk.
      filter: { code: UNWASM_EXTERNAL_MARKER },
      handler(code: string, chunk: RenderedChunk) {
        if (!(
          chunk.moduleIds.some((id) => WASM_ID_RE.test(id)) ||
          chunk.imports.some((id) => WASM_ID_RE.test(id))
        )) {
          return;
        }
        const s = new MagicString(code);
        const resolveImport = (id: string) => {
          if (typeof id !== "string") {
            return;
          }
          const asset = assets[id];
          if (!asset) {
            return;
          }
          const nestedLevel = chunk.fileName.split("/").filter(Boolean /* handle // */).length - 1;
          const relativeId = (nestedLevel ? "../".repeat(nestedLevel) : "./") + asset.name;
          return {
            relativeId,
            asset,
          };
        };
        for (const match of code.matchAll(UNWASM_EXTERNAL_RE)) {
          const resolved = resolveImport(match[2]);
          const index = match.index as number;
          const len = match[0].length;
          if (!resolved || !index) {
            console.warn(`Failed to resolve WASM import: ${JSON.stringify(match[1])}`);
            continue;
          }
          s.overwrite(index, index + len, resolved.relativeId);
        }
        if (s.hasChanged()) {
          return {
            code: s.toString(),
            // `includeContent: true` guarantees non-null `sourcesContent` entries
            map: s.generateMap({ includeContent: true }) as RawSourceMap,
          };
        }
      },
    };
  }

  return plugin;
}

/** @deprecated use unwasm export */
export const rollup = unwasm;
