import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { copyFile, cp, mkdir, readdir, readFile, rm, utimes, writeFile } from "node:fs/promises";
import { it, describe, expect } from "vitest";
import { evalModule } from "mlly";
import { nodeResolve as rollupNodeResolve } from "@rollup/plugin-node-resolve";
import { rollup } from "rollup";
import { rolldown } from "rolldown";
import { build as viteBuild, createServer, createServerModuleRunner } from "vite";
import { ESModulesEvaluator } from "vite/module-runner";
import { rspack } from "@rspack/core";
import { UnwasmPluginOptions, unwasm } from "../src/plugin";
import { unwasmRspack } from "../src/plugin/rspack";
import { sha1 } from "../src/plugin/shared";
import { originalPositionFor, sourceContentFor, TraceMap } from "@jridgewell/trace-mapping";
import { basename, dirname, join } from "node:path";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

await rm(r(".tmp"), { recursive: true }).catch(() => {});

const builds = [
  { builder: "rollup", buildFn: _rollupBuild },
  { builder: "rolldown", buildFn: _rolldownBuild },
  { builder: "vite", buildFn: _viteBuild },
  { builder: "rspack", buildFn: _rspackBuild },
];

for (const { builder, buildFn } of builds) {
  describe(`plugin:${builder}`, () => {
    it("inline", async () => {
      const { output } = await buildFn("fixture/static-import.mjs", `${builder}-inline`, {});
      const code = output[0].code;
      const mod = await evalModule(code, {
        url: r("fixture/static-import.mjs"),
      });
      expect(mod.test()).toBe("OK");
    });

    it("inline compressed", async () => {
      const { output } = await buildFn(
        "fixture/static-import.mjs",
        `${builder}-inline-compressed`,
        { compress: true },
      );
      const code = output[0].code;
      expect(code).toContain("H4sI"); // base64 of the gzip magic bytes
      expect(code).not.toContain("AGFzbQ"); // base64 of the wasm magic bytes
      const mod = await evalModule(code, {
        url: r("fixture/static-import.mjs"),
      });
      expect(mod.test()).toBe("OK");
    });

    it("esmImport", async () => {
      const name = `${builder}-esm-import`;
      const { output } = await buildFn("fixture/dynamic-import.mjs", name, {
        esmImport: true,
      });

      // Chunk order differs per builder; find the chunk referencing the emitted wasm.
      const esmImport = (output as any[])
        .map((o) => ("code" in o ? o.code.match(/["'](\.\/wasm\/.+wasm)["']/)?.[1] : undefined))
        .find(Boolean);
      expect(esmImport).match(/\.\/wasm\/\w+-[\da-f]+\.wasm/);
      expect(existsSync(r(`.tmp/${name}/${esmImport}`))).toBe(true);

      const resText = await _evalCloudflare(name).then((r) => r.text());
      expect(resText).toBe("OK");
    });

    it("module", async () => {
      const { output } = await buildFn("fixture/module-import.mjs", `${builder}-module`, {});
      const code = output[0].code;
      const mod = await evalModule(code, {
        url: r(`fixture/${builder}-module.mjs`),
      });
      expect(mod.test()).toBe("OK");
    });

    it("esm-integration", async () => {
      const { output } = await buildFn("fixture/esm-integration.mjs", `${builder}-inline`, {});
      const code = output[0].code;
      const mod = await evalModule(code, {
        url: r("fixture/esm-integration.mjs"),
      });
      expect(mod.test()).toBe("OK");
    });

    it("esm-integration-missing-import", async () => {
      const error = await buildFn(
        "fixture/esm-integration-missing-import.mjs",
        `${builder}-inline`,
        {},
      ).catch((error_) => error_);
      // Rolldown-based builders aggregate build errors into `errors`.
      const causes = [error, ...(error.errors || [])];
      // Rollup-family builders tag this as `MISSING_EXPORT`; rspack reports an
      // `ESModulesLinkingError` with no code, so match on either signal.
      const reasons = causes.map((c) => `${c.code ?? ""} ${c.message ?? ""}`);
      expect(reasons.some((r) => r.includes("MISSING_EXPORT") || r.includes("was not found"))).toBe(
        true,
      );
      expect(reasons.some((r) => r.includes("badImportName"))).toBe(true);
    });
  });
}

// Behaviour specific to the rspack integration, kept out of the shared matrix.
describe("plugin:rspack (specifics)", () => {
  it("rejects rspack versions before 2", () => {
    const compiler = { rspack: { rspackVersion: "1.7.12" } } as any;
    expect(() => unwasmRspack().apply(compiler)).toThrow("requires rspack >= 2 (found 1.7.12)");
  });

  it("distinguishes ?module from a plain import of the same binary", async () => {
    const { output } = await _rspackBuild("fixture/mixed-module-import.mjs", "rspack-mixed", {});
    const mod = await evalModule(output[0].code, { url: r("fixture/mixed-module-import.mjs") });
    expect(await mod.test()).toBe("OK");
  });

  it("leaves unresolvable imports to rspack's own diagnostics", async () => {
    const error = await _rspackBuild("fixture/missing-wasm.mjs", "rspack-missing", {}).catch(
      (error_) => error_,
    );
    expect(error.message).toContain("Module not found");
    expect(error.message).toContain("does-not-exist.wasm");
  });

  // A binary exposed only under the `import` condition must still be resolved
  // by the plugin, rather than silently falling through to rspack's native
  // `webassembly/async` handling.
  it("resolves .wasm exposed through `import` export conditions", async () => {
    const dir = r(".tmp/rspack-conditions");
    const src = r(".tmp/rspack-conditions-src");
    const pkg = join(src, "node_modules/cond-pkg");
    await mkdir(pkg, { recursive: true });
    await copyFile(r("node_modules/@fixture/wasm/sum.wasm"), join(pkg, "sum.wasm"));
    await writeFile(
      join(pkg, "package.json"),
      JSON.stringify({ name: "cond-pkg", exports: { "./sum.wasm": { import: "./sum.wasm" } } }),
    );
    await writeFile(
      join(src, "entry.mjs"),
      `import { sum } from "cond-pkg/sum.wasm";\nexport const test = () => sum(1, 2);\n`,
    );

    const stats = await _rspack({
      entry: join(src, "entry.mjs"),
      context: src,
      target: ["node", "es2022"],
      output: {
        path: dir,
        filename: "[name].mjs",
        chunkFormat: "module",
        library: { type: "modern-module" },
        asyncChunks: false,
        clean: true,
      },
      plugins: [unwasmRspack({})],
    });
    const { errors, assets } = stats.toJson({ errors: true, assets: true });
    expect(errors).toEqual([]);
    // Inlined by unwasm; rspack's native handling would emit a `.wasm` asset.
    expect(assets.map((a: any) => a.name).filter((n: string) => n.endsWith(".wasm"))).toEqual([]);
    const mod = await import(pathToFileURL(join(dir, "main.mjs")).href);
    expect(mod.test()).toBe(3);
  });

  // Regression guard: the plugin must not depend on `asyncChunks` being off.
  // `[name]` is required because `modern-module` emits a separate runtime chunk.
  it("supports code splitting with rspack's default async chunks", async () => {
    const dir = r(".tmp/rspack-async");
    const stats = await _rspack({
      entry: r("fixture/dynamic-import.mjs"),
      context: r("fixture"),
      target: ["node", "es2022"],
      output: {
        path: dir,
        filename: "[name].mjs",
        chunkFilename: "[name].mjs",
        chunkFormat: "module",
        library: { type: "modern-module" },
        clean: true,
      },
      plugins: [unwasmRspack({})],
    });
    expect(stats.toJson({ errors: true }).errors).toEqual([]);
    const mod = await import(pathToFileURL(`${dir}/main.mjs`).href);
    expect(await mod.test()).toBe("OK");
  });

  // The specifier rewrite shortens the line it sits on, so it has to run before
  // the source map is generated. Rewriting afterwards leaves every mapping to
  // the right of the import pointing at the wrong original column.
  it("keeps source maps accurate across the esmImport rewrite", async () => {
    const dir = r(".tmp/rspack-sourcemap");
    const stats = await _rspack({
      entry: r("fixture/static-import.mjs"),
      context: r("fixture"),
      devtool: "source-map",
      target: ["web", "es2022"],
      output: {
        path: dir,
        filename: "index.mjs",
        chunkFormat: "module",
        library: { type: "modern-module" },
        asyncChunks: false,
        clean: true,
      },
      plugins: [unwasmRspack({ esmImport: true })],
    });
    expect(stats.toJson({ errors: true }).errors).toEqual([]);

    const code = await readFile(`${dir}/index.mjs`, "utf8");
    const map = new TraceMap(JSON.parse(await readFile(`${dir}/index.mjs.map`, "utf8")));

    // A token to the right of the rewritten specifier, on the same line.
    const lines = code.split("\n");
    const line = lines.findIndex((l) => l.includes('import("./wasm/'));
    expect(line).toBeGreaterThan(-1);
    const column = lines[line].indexOf(".then");
    expect(column).toBeGreaterThan(-1);

    const original = originalPositionFor(map, { line: line + 1, column });
    expect(original.source).toContain(".unwasm.mjs");

    // It must land on the same token in the generated binding, not 15 columns
    // (`unwasm-external:` minus `./`) to its left.
    const sourceText = sourceContentFor(map, original.source!)!;
    expect(sourceText.split("\n")[original.line! - 1].slice(original.column!)).toMatch(/^\.then\b/);
  });

  // Bindings are cached for the compiler's lifetime, so one whose import was
  // removed has to be dropped from the graph — otherwise it keeps its binary in
  // the watch set and gets regenerated on every subsequent rebuild.
  it("stops tracking a binding once its import is removed", async () => {
    const dir = r(".tmp/rspack-prune");
    const src = r(".tmp/rspack-prune-src");
    await mkdir(src, { recursive: true });
    await copyFile(r("node_modules/@fixture/wasm/sum.wasm"), join(src, "a.wasm"));
    await writeFile(
      `${src}/entry.mjs`,
      `import { sum } from "./a.wasm";\nexport const test = () => sum(1, 2);\n`,
    );

    // Watch mode, because that is where the binding cache the fix prunes is
    // reused: a plain second `run()` serves the entry from memory and never
    // sees the edit.
    const compiler = _rspack.compiler({
      entry: `${src}/entry.mjs`,
      context: src,
      target: ["node", "es2022"],
      output: {
        path: dir,
        filename: "[name].mjs",
        chunkFormat: "module",
        library: { type: "modern-module" },
        asyncChunks: false,
        clean: true,
      },
      plugins: [unwasmRspack({ esmImport: true })],
    });

    const wasmAssets = (stats: any) =>
      stats
        .toJson({ assets: true })
        .assets.map((a: any) => a.name)
        .filter((n: string) => n.endsWith(".wasm"));

    // Driven by observed state rather than callback count, since watch mode may
    // emit extra rebuilds. `fileDependencies` is seeded when a compilation
    // starts, so the binary only leaves the watch set on the rebuild *after*
    // the pruning pass runs — hence the third phase.
    let initial: { wasm: string[]; watched: string[] } | undefined;
    let final: { wasm: string[]; watched: string[] } | undefined;
    await new Promise<void>((resolve, reject) => {
      let phase: "importing" | "dropping" | "settling" = "importing";
      const timer = setTimeout(
        () => watching.close(() => reject(new Error("watch timed out"))),
        20_000,
      );
      const touch = (body: string) => setTimeout(() => writeFile(`${src}/entry.mjs`, body), 250);
      const watching = compiler.watch({ poll: 100 }, (error, stats: any) => {
        if (error) {
          clearTimeout(timer);
          watching.close(() => reject(error));
          return;
        }
        const round = {
          wasm: wasmAssets(stats),
          watched: [...stats.compilation.fileDependencies] as string[],
        };
        if (phase === "importing") {
          if (round.wasm.length === 0) {
            return; // binding not built yet
          }
          initial = round;
          phase = "dropping";
          touch(`export const test = () => 3;\n`);
        } else if (phase === "dropping") {
          if (round.wasm.length > 0) {
            return; // edit not picked up yet
          }
          phase = "settling";
          touch(`export const test = () => 4;\n`);
        } else {
          final = round;
          clearTimeout(timer);
          watching.close(() => resolve());
        }
      });
    });

    expect(initial!.wasm).toHaveLength(1);
    // `join`, as rspack reports native (`\`-separated on Windows) paths.
    expect(initial!.watched).toContain(join(src, "a.wasm"));
    // Import gone: no longer emitted, and dropped from the watch set.
    expect(final!.wasm).toEqual([]);
    expect(final!.watched).not.toContain(join(src, "a.wasm"));
  }, 30_000);

  // Virtual modules are absent from disk, so watching them makes the watcher
  // report them as removed and rebuild once right after startup.
  it("does not rebuild an idle watch after the initial build", async () => {
    const src = r(".tmp/rspack-idle-src");
    await mkdir(src, { recursive: true });
    await copyFile(r("node_modules/@fixture/wasm/sum.wasm"), join(src, "a.wasm"));
    await writeFile(
      join(src, "entry.mjs"),
      `import { sum } from "./a.wasm";\nexport const test = () => sum(1, 2);\n`,
    );
    // Files written just before watching count as changed on the first scan;
    // backdate them so only the plugin can cause a rebuild.
    const past = new Date(Date.now() - 60_000);
    for (const file of ["a.wasm", "entry.mjs"]) {
      await utimes(join(src, file), past, past);
    }

    const compiler = _rspack.compiler({
      entry: join(src, "entry.mjs"),
      context: src,
      target: ["node", "es2022"],
      output: {
        path: r(".tmp/rspack-idle"),
        filename: "[name].mjs",
        chunkFormat: "module",
        library: { type: "modern-module" },
        asyncChunks: false,
        clean: true,
      },
      plugins: [unwasmRspack({})],
    });

    let builds = 0;
    await new Promise<void>((resolve, reject) => {
      const watching = compiler.watch({ poll: 100 }, (error) => {
        if (error) {
          watching.close(() => reject(error));
          return;
        }
        // Only the first build schedules the close, so any rebuild within the
        // idle window is counted.
        if (++builds === 1) {
          setTimeout(() => watching.close(() => resolve()), 1000);
        }
      });
    });

    expect(builds).toBe(1);
  }, 30_000);

  it("rebuilds and re-emits when a watched .wasm changes", async () => {
    const dir = r(".tmp/rspack-watch");
    const src = r(".tmp/rspack-watch-src");
    // Derived rather than hard-coded, so a fixture bump does not read as a
    // plugin failure.
    const before = `live-${sha1(await readFile(r("node_modules/@fixture/wasm/sum.wasm")))}.wasm`;
    const after = `live-${sha1(await readFile(r("node_modules/@fixture/wasm/rand.wasm")))}.wasm`;
    await mkdir(src, { recursive: true });
    await copyFile(r("node_modules/@fixture/wasm/sum.wasm"), `${src}/live.wasm`);
    await writeFile(
      `${src}/entry.mjs`,
      `import { sum } from "./live.wasm";\nexport function test() { return sum(1, 2); }\n`,
    );

    const compiler = _rspack.compiler({
      entry: `${src}/entry.mjs`,
      context: src,
      target: ["node", "es2022"],
      output: {
        path: dir,
        filename: "[name].mjs",
        chunkFilename: "[name].mjs",
        chunkFormat: "module",
        library: { type: "modern-module" },
        clean: true,
      },
      plugins: [unwasmRspack({ esmImport: true })],
    });

    const emitted: string[][] = [];
    // Per-build details, reported if the expected rebuild never arrives.
    const rounds: unknown[] = [];
    await new Promise<void>((resolve, reject) => {
      let swapped = false;
      const timer = setTimeout(
        () =>
          watching.close(() =>
            reject(new Error(`watch timed out: ${JSON.stringify({ after, rounds }, null, 2)}`)),
          ),
        20_000,
      );
      const watching = compiler.watch({ poll: 100 }, (error, stats: any) => {
        // Surface the real failure instead of letting it time out below.
        if (error) {
          clearTimeout(timer);
          watching.close(() => reject(error));
          return;
        }
        emitted.push(existsSync(`${dir}/wasm`) ? readdirSync(`${dir}/wasm`).sort() : []);
        const { errors, warnings } = stats.toJson({ errors: true, warnings: true });
        rounds.push({
          wasm: emitted.at(-1),
          modified: [...((compiler as any).modifiedFiles || [])],
          removed: [...((compiler as any).removedFiles || [])],
          problems: [...errors, ...warnings].map((p: any) => p.message.slice(0, 300)),
        });
        if (!swapped) {
          swapped = true;
          // `sum.wasm` -> `rand.wasm`: different content, so a different hash.
          // Written rather than copied: on Windows `copyFile` keeps the source's
          // older mtime, so the watcher never registers the change.
          setTimeout(
            async () =>
              writeFile(
                join(src, "live.wasm"),
                await readFile(r("node_modules/@fixture/wasm/rand.wasm")),
              ),
            250,
          );
        } else if (emitted.at(-1)?.[0] === after) {
          clearTimeout(timer);
          watching.close(() => resolve());
        }
      });
    });

    // The rebuilt output references only the new binary; the stale one is gone.
    expect(emitted[0]).toEqual([before]);
    expect(emitted.at(-1)).toEqual([after]);
    const code = await readFile(`${dir}/main.mjs`, "utf8");
    expect(code).toContain(`wasm/${after}`);
    expect(code).not.toContain(before);
  }, 30_000);
});

describe("plugin:filters", () => {
  const input = r("fixture/static-import.mjs");
  const hosts = {
    rollup: (plugin: any) =>
      rollup({ input, plugins: [rollupNodeResolve({}), plugin] }).then((b) =>
        b.generate({ format: "esm" }),
      ),
    rolldown: (plugin: any) =>
      rolldown({ input, plugins: [plugin] }).then((b) => b.generate({ format: "esm" })),
    vite: (plugin: any) =>
      viteBuild({
        configFile: false,
        logLevel: "silent",
        plugins: [plugin],
        build: { write: false, target: "esnext", lib: { entry: input, formats: ["es"] } },
      }),
  };

  // Rollup 5 never matches `\0` ids, native filters must remain for the others.
  it.each([
    ["rollup", false],
    ["rolldown", true],
    ["vite", true],
  ] as const)("%s keeps id filters: %s", async (host, kept) => {
    const plugin = unwasm({});
    await hosts[host](plugin);
    expect("filter" in plugin.resolveId).toBe(kept);
    expect("filter" in plugin.load).toBe(kept);
    expect("filter" in plugin.transform).toBe(true);
  });
});

describe("plugin:output hooks", () => {
  it("are not registered without esmImport", () => {
    for (const plugin of [unwasm({}), unwasm({ esmImport: false })]) {
      expect(plugin).not.toHaveProperty("renderChunk");
      expect(plugin).not.toHaveProperty("generateBundle");
    }
  });

  it("are registered with esmImport", () => {
    const plugin = unwasm({ esmImport: true });
    expect(plugin.generateBundle).toBeTypeOf("function");
    expect(plugin.renderChunk!.handler).toBeTypeOf("function");
    // No `\0` prefix: chunks hold it either raw or escaped.
    expect(plugin.renderChunk!.filter).toEqual({ code: "unwasm:external:" });
  });

  const wasmId = r("../examples/sum.wasm") + "?module";
  const modules: Record<string, string> = {
    entry: `export const load = () => import("wasm");`,
    wasm: `export { default } from ${JSON.stringify(wasmId)};`,
  };

  // Rollup ignores the filter, so both have to produce the same rewrite.
  for (const { builder, bundle, calls } of [
    { builder: "rollup", bundle: rollup, calls: ["index.mjs", "wasm.mjs"] },
    { builder: "rolldown", bundle: rolldown as unknown as typeof rollup, calls: ["wasm.mjs"] },
  ]) {
    it(`${builder} calls renderChunk for ${calls.join(", ")}`, async () => {
      const plugin = unwasm({ esmImport: true });
      const { handler } = plugin.renderChunk!;
      const called: string[] = [];
      plugin.renderChunk!.handler = function (code, chunk) {
        called.push(chunk.fileName);
        return handler.call(this, code, chunk);
      };
      const build = await bundle({
        input: "entry",
        plugins: [
          {
            name: "entry",
            resolveId: (id) => (id in modules || id === wasmId ? id : undefined),
            load: (id) => modules[id],
          },
          plugin,
        ],
      });
      const { output } = await build.generate({
        format: "esm",
        entryFileNames: "index.mjs",
        chunkFileNames: "wasm.mjs",
      });
      expect(called.sort()).toEqual(calls);

      const chunk = output.find((o) => o.fileName === "wasm.mjs") as { code: string };
      const asset = output.find((o) => o.type === "asset")!;
      expect(chunk.code).toMatch(/import\(["']\.\/wasm\/sum-[\da-f]+\.wasm["']\)/);
      expect(chunk.code).toContain(`./${asset.fileName}`);
      expect(chunk.code).not.toContain("unwasm:external:");
    });
  }
});

describe("plugin:esmImportPath", () => {
  const wasmDir = r("node_modules/@fixture/wasm/");
  // Posix, Windows and URL paths, none of them reachable from the bundle
  const paths: Record<string, (file: string) => string> = {
    absolute: (file) => `/source/${basename(file)}`,
    query: (file) => `/source/${basename(file)}?module`,
    windows: (file) => "C:\\source\\" + basename(file),
    file: (file) => pathToFileURL(file).href,
    scheme: (file) => pathToFileURL(file).href.replace(/^file:/, "custom:"),
  };

  for (const { builder, buildFn } of builds) {
    describe(builder, () => {
      it.each(Object.keys(paths))("keeps the path as is: %s", async (type) => {
        const esmImportPath = paths[type];
        const name = `${builder}-esm-import-path-${type}`;
        const { output } = await buildFn("fixture/dynamic-import.mjs", name, {
          esmImport: true,
          esmImportPath,
        });
        const code = (output as any[]).map((o) => o.code || "").join("\n");
        // Quotes differ per builder
        const imports = [...code.matchAll(/import\((["'`])(.+?\.wasm.*?)\1\)/g)].map((m) =>
          m[2].replaceAll("\\\\", "\\"),
        );
        expect(imports.sort()).toEqual(
          ["rand.wasm", "sum.wasm"].map((file) => esmImportPath(join(wasmDir, file))).sort(),
        );
        expect(code).not.toMatch(/unwasm[:-]external:/);
        const files = await readdir(r(`.tmp/${name}`), { recursive: true });
        expect(files.filter((file) => file.endsWith(".wasm"))).toEqual([]);
      });

      it.each(["dynamic-import", "module-import", "mixed-module-import"])(
        "runs in workerd: %s",
        async (fixture) => {
          const name = `${builder}-esm-import-path-run-${fixture}`;
          await buildFn(`fixture/${fixture}.mjs`, name, {
            esmImport: true,
            esmImportPath: paths.absolute,
          });
          await cp(wasmDir, r(`.tmp/${name}/source`), {
            recursive: true,
            filter: (file) => !/\.(mjs|json)$/.test(file),
          });
          const res = await _evalCloudflare(name);
          expect(await res.text()).toBe("OK");
        },
      );
    });
  }

  it.each([
    ["", { lazy: true }],
    ["", {}],
    ["?module", { lazy: true }],
    ["?module", {}],
  ])("is used by every binding: %s %o", (query, pluginOpts) => {
    const file = r("../examples/sum.wasm");
    const plugin = unwasm({ ...pluginOpts, esmImport: true, esmImportPath: paths.windows });
    const source = readFileSync(file).toString("binary");
    const ctx = {} as any;
    const { code } = plugin.transform.handler.call(ctx, source, file + query) as { code: string };
    expect(code).toContain(String.raw`import("C:\\source\\sum.wasm")`);
    // Self-contained: hosts without a bundler cannot import virtual modules
    expect(code).not.toContain("unwasm:");
    // Only external when imported by the binding
    const resolveId = plugin.resolveId.handler;
    const id = paths.windows(file);
    expect(resolveId.call(ctx, id, file + query)).toEqual({ id, external: true });
    const resolve = () => null;
    expect(resolveId.call({ resolve } as any, id, r("entry.mjs"))).toBe(null);
  });

  // `lazy` inlines a helper that depends on another one, which must not leak in the binding
  it("lazy binding supports a wasm export named like an inner helper", async () => {
    const name = "getExports";
    // (module (func (export "getExports") (result i32) i32.const 42))
    const source = Buffer.from([
      0,
      97,
      115,
      109,
      1,
      0,
      0,
      0,
      1,
      5,
      1,
      96,
      0,
      1,
      127,
      3,
      2,
      1,
      0,
      7,
      name.length + 4,
      1,
      name.length,
      ...Buffer.from(name),
      0,
      0,
      10,
      6,
      1,
      4,
      0,
      65,
      42,
      11,
    ]);
    const plugin = unwasm({ lazy: true, esmImport: true, esmImportPath: paths.absolute });
    const { code } = plugin.transform.handler.call(
      {} as any,
      source.toString("binary"),
      "/source/a.wasm",
    ) as { code: string };
    const bytes = JSON.stringify([...source]);
    const mod = await evalModule(
      code.replace(
        'import("/source/a.wasm")',
        `Promise.resolve(new WebAssembly.Module(new Uint8Array(${bytes})))`,
      ),
    );
    expect(await mod.getExports()).toBe(42);
  });

  it("does not register the output hooks", () => {
    const plugin = unwasm({ esmImport: true, esmImportPath: paths.file });
    expect(plugin).not.toHaveProperty("renderChunk");
    expect(plugin).not.toHaveProperty("generateBundle");
  });

  it("is ignored without esmImport", async () => {
    const { output } = await _rollupBuild("fixture/static-import.mjs", "path-only", {
      esmImportPath: () => expect.unreachable(),
    });
    const mod = await evalModule(output[0].code, { url: r("fixture/static-import.mjs") });
    expect(mod.test()).toBe("OK");
  });

  it.each(["rollup", "rspack"])("%s rejects a path the hooks cannot match", async (builder) => {
    const { buildFn } = builds.find((b) => b.builder === builder)!;
    const error = await buildFn("fixture/static-import.mjs", `${builder}-bad-path`, {
      esmImport: true,
      silent: true,
      esmImportPath: () => "custom:sum",
    }).catch((error_) => error_);
    expect(error.message).toContain("`esmImportPath` has to return a path ending with `.wasm`");
  });

  // No bundle is written: modules are transformed one by one and run by a module runner.
  describe("vite dev", () => {
    const load = async (fixture: string, pluginOpts: UnwasmPluginOptions) => {
      const server = await createServer({
        configFile: false,
        logLevel: "silent",
        root: r("fixture"),
        server: { middlewareMode: true, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true },
        ssr: { noExternal: true },
        plugins: [unwasm(pluginOpts)],
      });
      const external: string[] = [];
      // Like workerd, which gives a compiled module for a `.wasm` import
      class Evaluator extends ESModulesEvaluator {
        override async runExternalModule(id: string) {
          external.push(id);
          const file = fileURLToPath(id.replace(/^wasm:/, "file:"));
          return { default: new WebAssembly.Module(await readFile(file)) };
        }
      }
      const runner = createServerModuleRunner(server.environments.ssr, {
        hmr: false,
        evaluator: new Evaluator(),
      });
      try {
        const mod = await runner.import(r(`fixture/${fixture}.mjs`));
        return { result: await mod.test(), external };
      } finally {
        await runner.close();
        await server.close();
      }
    };
    // Vite leaves imports of an unknown `<scheme>://` to the runtime
    const esmImportPath = (file: string) => pathToFileURL(file).href.replace(/^file:/, "wasm:");

    it.each([
      ["dynamic-import", ["rand.wasm", "sum.wasm"]],
      ["static-import", ["rand.wasm", "sum.wasm"]],
      ["module-import", ["sum.wasm"]],
      ["esm-integration", ["add-esmi.wasm"]],
    ])("imports the original file: %s", async (fixture, files) => {
      const { result, external } = await load(fixture, { esmImport: true, esmImportPath });
      expect(result).toBe("OK");
      expect(external.sort()).toEqual(files.map((file) => esmImportPath(join(wasmDir, file))));
    });

    it("cannot load the placeholder of esmImport alone", async () => {
      await expect(load("static-import", { esmImport: true })).rejects.toThrow("unwasm:external:");
    });
  });
});

describe("plugin:sync", () => {
  // Hosts running hooks inside sync loader hooks (e.g. env-runner's self
  // runner) return `this.resolve()` results directly and can't await hooks.
  it("hooks do not return promises with a sync resolve", () => {
    const plugin = unwasm({});
    const wasmPath = r("../examples/add-esmi.wasm");
    const ctx = {
      resolve: (id: string) => ({ id: "file://" + id, external: false, meta: {} }),
      addWatchFile: () => {},
      emitFile: () => "",
      warn: () => {},
    };

    const resolved = plugin.resolveId.handler.call(ctx, wasmPath, undefined);
    expect(resolved).not.toBeInstanceOf(Promise);
    expect(resolved).toMatchObject({ id: wasmPath, external: false });

    const loaded = plugin.load.handler.call(ctx, wasmPath);
    expect(typeof loaded).toBe("string");

    const transformed = plugin.transform.handler.call(ctx, loaded as string, wasmPath);
    expect(transformed).not.toBeInstanceOf(Promise);
    expect((transformed as { code: string }).code).toContain("export const addImported");
  });
});

// --- Utils ---

/** Promisified single-shot rspack build with the shared defaults. */
function _rspack(config: any) {
  return new Promise<any>((resolve, reject) =>
    rspack(_rspackConfig(config), (error, stats) => (error ? reject(error) : resolve(stats))),
  );
}
_rspack.compiler = (config: any) => rspack(_rspackConfig(config));

function _rspackConfig(config: any) {
  return {
    mode: "development",
    devtool: false,
    optimization: { minimize: false, splitChunks: false },
    ...config,
  };
}

async function _rollupBuild(entry: string, name: string, pluginOpts: UnwasmPluginOptions) {
  const build = await rollup({
    input: r(entry),
    plugins: [rollupNodeResolve({}), unwasm(pluginOpts)],
  });
  return await build.write({
    format: "esm",
    entryFileNames: "index.mjs",
    chunkFileNames: "[name].mjs",
    dir: r(`.tmp/${name}`),
  });
}

async function _rolldownBuild(entry: string, name: string, pluginOpts: UnwasmPluginOptions) {
  const build = await rolldown({
    input: r(entry),
    plugins: [unwasm(pluginOpts) as any],
  });
  return await build.write({
    format: "esm",
    entryFileNames: "index.mjs",
    chunkFileNames: "[name].mjs",
    dir: r(`.tmp/${name}`),
  });
}

async function _viteBuild(entry: string, name: string, pluginOpts: UnwasmPluginOptions) {
  const build = await viteBuild({
    logLevel: "warn",
    root: dirname(r(entry)),
    plugins: [unwasm(pluginOpts)],
    build: {
      lib: { entry: r(entry), formats: ["es"] },
      rollupOptions: {
        output: {
          format: "esm",
          entryFileNames: "index.mjs",
          chunkFileNames: "[name].mjs",
          dir: r(`.tmp/${name}`),
        },
      },
      minify: false,
      emptyOutDir: true,
      outDir: r(`.tmp/${name}`),
    },
  });
  return (build as any)[0];
}

async function _rspackBuild(entry: string, name: string, pluginOpts: UnwasmPluginOptions) {
  const stats = await new Promise<any>((resolve, reject) => {
    rspack(
      {
        entry: r(entry),
        mode: "development",
        devtool: false,
        target: ["web", "es2022"],
        context: dirname(r(entry)),
        output: {
          path: r(`.tmp/${name}`),
          filename: "index.mjs",
          chunkFilename: "[name].mjs",
          chunkFormat: "module",
          // `modern-module` emits runtime-free ESM, closest to the other builders.
          library: { type: "modern-module" },
          // Single initial chunk: the constant `filename` above would otherwise
          // collide with `modern-module`'s separate runtime chunk. Async chunks
          // are covered separately in the rspack-specific tests below.
          asyncChunks: false,
          clean: true,
        },
        optimization: { minimize: false, splitChunks: false },
        plugins: [unwasmRspack(pluginOpts)],
      },
      (error, stats_) => (error ? reject(error) : resolve(stats_)),
    );
  });

  const { errors, assets } = stats.toJson({ errors: true, assets: true });
  if (errors?.length) {
    // Mirror rolldown's aggregated shape so the shared assertions apply.
    throw Object.assign(new Error(errors[0].message), { errors, code: errors[0].code });
  }

  // Entry chunk first, matching the other builders' output ordering.
  const names: string[] = assets
    .map((a: any) => a.name)
    .filter((n: string) => !n.endsWith(".wasm"))
    .sort((a: string, b: string) => Number(b === "index.mjs") - Number(a === "index.mjs"));

  return {
    output: await Promise.all(
      names.map(async (fileName) => ({
        fileName,
        code: await readFile(r(`.tmp/${name}/${fileName}`), "utf8"),
      })),
    ),
  };
}

async function _evalCloudflare(name: string) {
  const { Miniflare } = await import("miniflare");
  const root = r(`.tmp/${name}`);
  const files = await readdir(root, { recursive: true });
  const outputModules = await Promise.all(
    files
      .filter((file) => /\.(mjs|wasm)$/.test(file))
      .map(async (file) => [
        file.replaceAll("\\", "/"),
        {
          type: file.endsWith(".wasm") ? ("wasm" as const) : ("esm" as const),
          contents: new Uint8Array(await readFile(join(root, file))),
        },
      ]),
  );
  const mf = new Miniflare({
    workers: [
      {
        config: {
          name: "test",
          compatibilityDate: "2026-01-01",
          manifest: {
            mainModule: "_mf.mjs",
            modules: {
              ...Object.fromEntries(outputModules),
              "_mf.mjs": {
                type: "esm",
                contents: `
import { test } from "./index.mjs";
export default {
  async fetch(request, env, ctx) {
    return new Response(await test());
  }
}
`,
              },
            },
          },
        },
      },
    ],
  });
  const res = await mf.dispatchFetch("http://localhost");
  // Read the body first: disposing closes the connection
  const body = await res.text();
  await mf.dispose();
  return new Response(body, { status: res.status });
}
