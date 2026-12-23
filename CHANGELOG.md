# Changelog

## v0.6.5

[compare changes](https://github.com/unjs/unwasm/compare/v0.6.4...v0.6.5)

### 🚀 Enhancements

- **plugin:** Add `esmImportPath` option ([#132](https://github.com/unjs/unwasm/pull/132))

### ❤️ Contributors

- Pi0x <x@pi0.io>

## v0.6.4

[compare changes](https://github.com/unjs/unwasm/compare/v0.6.3...v0.6.4)

### 🚀 Enhancements

- **plugin:** Support rollup 5 ([#131](https://github.com/unjs/unwasm/pull/131))

### 🔥 Performance

- **plugin:** Skip output hooks without `esmImport` ([#130](https://github.com/unjs/unwasm/pull/130))

### 🏡 Chore

- Update deps ([d74fb20](https://github.com/unjs/unwasm/commit/d74fb20))

### ❤️ Contributors

- Pi0x <x@pi0.io>
- Pooya Parsa ([@pi0](https://github.com/pi0))

## v0.6.3

[compare changes](https://github.com/unjs/unwasm/compare/v0.6.2...v0.6.3)

### 🚀 Enhancements

- **plugin:** Add rspack plugin ([#107](https://github.com/unjs/unwasm/pull/107))

### 🩹 Fixes

- **plugin:** Require rspack >= 2 in the rspack plugin ([935c88f](https://github.com/unjs/unwasm/commit/935c88f))
- **plugin:** Detect changed rspack wasm binaries by content ([7426e90](https://github.com/unjs/unwasm/commit/7426e90))

### 🏡 Chore

- Update deps ([a53eae7](https://github.com/unjs/unwasm/commit/a53eae7))

### ✅ Tests

- Report rebuild details when the rspack wasm watch test times out ([92b58d6](https://github.com/unjs/unwasm/commit/92b58d6))
- Write instead of copy the swapped binary in the rspack watch test ([d04d697](https://github.com/unjs/unwasm/commit/d04d697))

### ❤️ Contributors

- Pooya Parsa <pooya@pi0.io>
- Pi0x <x@pi0.io>

## v0.6.2

[compare changes](https://github.com/unjs/unwasm/compare/v0.6.1...v0.6.2)

### 🚀 Enhancements

- **plugin:** Synchronous plugin hooks ([6fb5295](https://github.com/unjs/unwasm/commit/6fb5295))

### 🏡 Chore

- Update deps ([d091a2d](https://github.com/unjs/unwasm/commit/d091a2d))

### ❤️ Contributors

- Pooya Parsa <pooya@pi0.io>

## v0.6.1

[compare changes](https://github.com/unjs/unwasm/compare/v0.6.0...v0.6.1)

### 🔥 Performance

- Use `Uint8Array.fromBase64` if avaliable ([#117](https://github.com/unjs/unwasm/pull/117))

### 🩹 Fixes

- **plugin:** Fall back to module mode when a binary cannot be parsed ([#112](https://github.com/unjs/unwasm/pull/112))

### 🏡 Chore

- Update release script ([b7a0a38](https://github.com/unjs/unwasm/commit/b7a0a38))
- Improve readme ([d97383b](https://github.com/unjs/unwasm/commit/d97383b))
- Update deps ([4bbf032](https://github.com/unjs/unwasm/commit/4bbf032))
- Update release script ([cc629ab](https://github.com/unjs/unwasm/commit/cc629ab))

### ❤️ Contributors

- Pooya Parsa <pooya@pi0.io>
- Mochammad Fadhlan Al-Ghiffari
- Jeremy Nguyen <nguyen.jeremyt@gmail.com>

## v0.6.0

[compare changes](https://github.com/unjs/unwasm/compare/v0.5.3...v0.6.0)

### 🚀 Enhancements

- **parser:** Preserve the kind of each import ([#106](https://github.com/unjs/unwasm/pull/106))

### 🩹 Fixes

- **parser:** Validate function name bounds before applying them ([7bea530](https://github.com/unjs/unwasm/commit/7bea530))

### 💅 Refactors

- **tools:** ⚠️  Replace webassemblyjs with a built-in wasm parser ([#104](https://github.com/unjs/unwasm/pull/104))
- Inline `readNearestPackageJSON` impl ([9901856](https://github.com/unjs/unwasm/commit/9901856))
- Inline knitwork utils ([5665f9f](https://github.com/unjs/unwasm/commit/5665f9f))
- Use `node:fs` ([b956499](https://github.com/unjs/unwasm/commit/b956499))

### 📦 Build

- Move mlly to devDependencies ([2445529](https://github.com/unjs/unwasm/commit/2445529))
- Stop packaging examples ([df640c2](https://github.com/unjs/unwasm/commit/df640c2))

### 🌊 Types

- Standalone `Plugin` types ([210f67e](https://github.com/unjs/unwasm/commit/210f67e))

### 🏡 Chore

- Update dependencies ([1dc1638](https://github.com/unjs/unwasm/commit/1dc1638))
- Update tsconfig ([518c12f](https://github.com/unjs/unwasm/commit/518c12f))
- Update tsconfig ([f0477e0](https://github.com/unjs/unwasm/commit/f0477e0))
- Apply automated updates ([a92a2a3](https://github.com/unjs/unwasm/commit/a92a2a3))
- Lint work oxlint and oxfmt ([3e51361](https://github.com/unjs/unwasm/commit/3e51361))
- Apply automated updates ([a4d24a3](https://github.com/unjs/unwasm/commit/a4d24a3))

### ✅ Tests

- Add rolldown to plugin build suite ([7ec95cf](https://github.com/unjs/unwasm/commit/7ec95cf))
- Fix implicit any in plugin build suite ([51ad712](https://github.com/unjs/unwasm/commit/51ad712))

#### ⚠️ Breaking Changes

- **tools:** ⚠️  Replace webassemblyjs with a built-in wasm parser ([#104](https://github.com/unjs/unwasm/pull/104))

### ❤️ Contributors

- Pi0x <x@pi0.io>
- Pooya Parsa ([@pi0](https://github.com/pi0))

## v0.5.3

[compare changes](https://github.com/unjs/unwasm/compare/v0.5.2...v0.5.3)

### 🩹 Fixes

- **plugin:** Narrow `.wasm` extension matcher ([#81](https://github.com/unjs/unwasm/pull/81))

### 🏡 Chore

- Update lockfile ([470ad96](https://github.com/unjs/unwasm/commit/470ad96))

### ❤️ Contributors

- Pooya Parsa ([@pi0](https://github.com/pi0))

## v0.5.2

[compare changes](https://github.com/unjs/unwasm/compare/v0.5.1...v0.5.2)

### 🩹 Fixes

- **plugin:** Fix external id resolution ([10641ef](https://github.com/unjs/unwasm/commit/10641ef))

### ❤️ Contributors

- Pooya Parsa ([@pi0](https://github.com/pi0))

## v0.5.1

[compare changes](https://github.com/unjs/unwasm/compare/v0.5.0...v0.5.1)

### 🔥 Performance

- **plugin:** Use native hook filters ([865092e](https://github.com/unjs/unwasm/commit/865092e))

### 🏡 Chore

- Update deps ([e014fdd](https://github.com/unjs/unwasm/commit/e014fdd))
- Remove prisma related tests ([f182144](https://github.com/unjs/unwasm/commit/f182144))
- Remove unused imports ([31089be](https://github.com/unjs/unwasm/commit/31089be))
- Update lockfile ([1d65ade](https://github.com/unjs/unwasm/commit/1d65ade))

### ❤️ Contributors

- Pooya Parsa ([@pi0](https://github.com/pi0))

## v0.5.0

[compare changes](https://github.com/unjs/unwasm/compare/v0.4.2...v0.5.0)

### 🚀 Enhancements

- ⚠️ Auto fallback to module mode ([#76](https://github.com/unjs/unwasm/pull/76))

### 🏡 Chore

- Update deps ([6bf42fe](https://github.com/unjs/unwasm/commit/6bf42fe))

#### ⚠️ Breaking Changes

- ⚠️ Auto fallback to module mode ([#76](https://github.com/unjs/unwasm/pull/76))

### ❤️ Contributors

- Pooya Parsa ([@pi0](https://github.com/pi0))

## v0.4.2

[compare changes](https://github.com/unjs/unwasm/compare/v0.4.1...v0.4.2)

### 🩹 Fixes

- **plugin:** Use `pre` order for `load` and `transform` ([f868aca](https://github.com/unjs/unwasm/commit/f868aca))

### 🏡 Chore

- Update release script ([2ea9732](https://github.com/unjs/unwasm/commit/2ea9732))

### ❤️ Contributors

- Pooya Parsa ([@pi0](https://github.com/pi0))

## v0.4.1

[compare changes](https://github.com/unjs/unwasm/compare/v0.4.0...v0.4.1)

### 📦 Build

- Update release script ([9487add](https://github.com/unjs/unwasm/commit/9487add))

### ❤️ Contributors

- Pooya Parsa ([@pi0](https://github.com/pi0))

## v0.4.0

[compare changes](https://github.com/unjs/unwasm/compare/v0.3.11...v0.4.0)

### 🚀 Enhancements

- Support direct ESM imports in wasm ([#55](https://github.com/unjs/unwasm/pull/55))

### 💅 Refactors

- Simplify plugin ([1d768a2](https://github.com/unjs/unwasm/commit/1d768a2))

### 📦 Build

- ⚠️ Esm-only dist ([81fcedf](https://github.com/unjs/unwasm/commit/81fcedf))

### 🏡 Chore

- **release:** V0.3.11 ([36466b3](https://github.com/unjs/unwasm/commit/36466b3))
- Update deps ([02c00fd](https://github.com/unjs/unwasm/commit/02c00fd))
- Apply automated updates ([dcd60bf](https://github.com/unjs/unwasm/commit/dcd60bf))

### ✅ Tests

- Add tests for vite ([96b534a](https://github.com/unjs/unwasm/commit/96b534a))

#### ⚠️ Breaking Changes

- ⚠️ Esm-only dist ([81fcedf](https://github.com/unjs/unwasm/commit/81fcedf))

### ❤️ Contributors

- Pooya Parsa ([@pi0](https://github.com/pi0))
- Brendan Dahl <brendan.dahl@gmail.com>

## v0.3.11

[compare changes](https://github.com/unjs/unwasm/compare/v0.3.10...v0.3.11)

### 🩹 Fixes

- Add missing opcodes to support parsing prisma wasm ([#68](https://github.com/unjs/unwasm/pull/68))

### ❤️ Contributors

- Pooya Parsa ([@pi0](https://github.com/pi0))

## v0.3.10

[compare changes](https://github.com/unjs/unwasm/compare/v0.3.9...v0.3.10)

### 💅 Refactors

- Split runtime logic ([44fd280](https://github.com/unjs/unwasm/commit/44fd280))
- Update pkg-types to v2 ([ffadf66](https://github.com/unjs/unwasm/commit/ffadf66))

### 📦 Build

- Update `webassemblyjs@1.13.2` ([a0336a3](https://github.com/unjs/unwasm/commit/a0336a3))

### 🏡 Chore

- **release:** V0.3.9 ([bad69a5](https://github.com/unjs/unwasm/commit/bad69a5))
- Update inline template highlighting ([adabaa8](https://github.com/unjs/unwasm/commit/adabaa8))
- Update repo ([123296a](https://github.com/unjs/unwasm/commit/123296a))
- Apply automated updates ([ce46b64](https://github.com/unjs/unwasm/commit/ce46b64))
- Update dev dependencies ([904f567](https://github.com/unjs/unwasm/commit/904f567))

### 🤖 CI

- Workaround corepack issue ([f8dbeb1](https://github.com/unjs/unwasm/commit/f8dbeb1))
- Update autofix action ([53e5c62](https://github.com/unjs/unwasm/commit/53e5c62))

### ❤️ Contributors

- Pooya Parsa ([@pi0](https://github.com/pi0))

## v0.3.9

[compare changes](https://github.com/unjs/unwasm/compare/v0.3.8...v0.3.9)

### 🩹 Fixes

- Update `@webassemblyjs/` deps to 1.12 ([ce6021e](https://github.com/unjs/unwasm/commit/ce6021e))

### 🏡 Chore

- Update deps ([908dd27](https://github.com/unjs/unwasm/commit/908dd27))

### ❤️ Contributors

- Pooya Parsa ([@pi0](http://github.com/pi0))

## v0.3.8

[compare changes](https://github.com/unjs/unwasm/compare/v0.3.7...v0.3.8)

### 🚀 Enhancements

- Support `?module` suffix for compatibility ([#23](https://github.com/unjs/unwasm/pull/23))

### 🩹 Fixes

- Generate safe imports code using `knitwork` ([#24](https://github.com/unjs/unwasm/pull/24))

### 🏡 Chore

- Update `@webassemblyjs/wasm-parser` ([e7d94ae](https://github.com/unjs/unwasm/commit/e7d94ae))
- Update readme ([eaa49e0](https://github.com/unjs/unwasm/commit/eaa49e0))

### ❤️ Contributors

- Pooya Parsa ([@pi0](http://github.com/pi0))

## v0.3.7

[compare changes](https://github.com/unjs/unwasm/compare/v0.3.6...v0.3.7)

### 🩹 Fixes

- **plugin:** Allow mixed exports for top level binding ([1c4efcd](https://github.com/unjs/unwasm/commit/1c4efcd))

### ❤️ Contributors

- Pooya Parsa ([@pi0](http://github.com/pi0))

## v0.3.6

[compare changes](https://github.com/unjs/unwasm/compare/v0.3.5...v0.3.6)

### 🩹 Fixes

- Patch to use `Buffer.alloc` instead of `new Buffer` ([d6262d7](https://github.com/unjs/unwasm/commit/d6262d7))

### ❤️ Contributors

- Pooya Parsa ([@pi0](http://github.com/pi0))

## v0.3.5

[compare changes](https://github.com/unjs/unwasm/compare/v0.3.4...v0.3.5)

### 🩹 Fixes

- Show better error for parse errors ([3273a03](https://github.com/unjs/unwasm/commit/3273a03))
- **plugin:** Soft warning when failed to parse wasm modules ([7852aa2](https://github.com/unjs/unwasm/commit/7852aa2))
- **plugin:** Handle `//` in chunk file names ([eefa78c](https://github.com/unjs/unwasm/commit/eefa78c))
- Patch parser to support narrow-width integer sign byte opcode ([ae90475](https://github.com/unjs/unwasm/commit/ae90475))

### 📦 Build

- Bundle webassemblyjs parse utils ([fe31895](https://github.com/unjs/unwasm/commit/fe31895))

### 🏡 Chore

- Fix lint issue ([3c37db1](https://github.com/unjs/unwasm/commit/3c37db1))

### ❤️ Contributors

- Pooya Parsa ([@pi0](http://github.com/pi0))

## v0.3.4

[compare changes](https://github.com/unjs/unwasm/compare/v0.3.3...v0.3.4)

### 🩹 Fixes

- **plugin:** Handle escaped \0 char for import rewrites ([3b6ae8e](https://github.com/unjs/unwasm/commit/3b6ae8e))

### ❤️ Contributors

- Pooya Parsa ([@pi0](http://github.com/pi0))

## v0.3.3

[compare changes](https://github.com/unjs/unwasm/compare/v0.3.2...v0.3.3)

### 🚀 Enhancements

- Automatically provide imports object using import map ([#11](https://github.com/unjs/unwasm/pull/11))

### 🏡 Chore

- Refactor tests ([e923340](https://github.com/unjs/unwasm/commit/e923340))
- Apply automated fixes ([b06f6f3](https://github.com/unjs/unwasm/commit/b06f6f3))

### ✅ Tests

- Fix windows ([6a930fa](https://github.com/unjs/unwasm/commit/6a930fa))

### ❤️ Contributors

- Pooya Parsa ([@pi0](http://github.com/pi0))
- Pooya ([@pi0](http://github.com/pi0))

## v0.3.2

[compare changes](https://github.com/unjs/unwasm/compare/v0.3.1...v0.3.2)

### 🚀 Enhancements

- Watch `.wasm` imports when loading ([ea9343f](https://github.com/unjs/unwasm/commit/ea9343f))

### 🩹 Fixes

- Use hashed name to escape paths ([7446cbf](https://github.com/unjs/unwasm/commit/7446cbf))

### 🏡 Chore

- Apply automated fixes ([e2f8a51](https://github.com/unjs/unwasm/commit/e2f8a51))

### ✅ Tests

- Copy wasm fixtures to allow running in windows ([3f51f39](https://github.com/unjs/unwasm/commit/3f51f39))

### 🤖 CI

- Enable testing on windows ([633f69a](https://github.com/unjs/unwasm/commit/633f69a))

### ❤️ Contributors

- Pooya Parsa ([@pi0](http://github.com/pi0))

## v0.3.1

[compare changes](https://github.com/unjs/unwasm/compare/v0.3.0...v0.3.1)

### 🩹 Fixes

- Always return init as default export ([705e178](https://github.com/unjs/unwasm/commit/705e178))

### 📦 Build

- Export commonjs ([7a544b4](https://github.com/unjs/unwasm/commit/7a544b4))

### 🌊 Types

- Export `UnwasmPluginOptions` ([deace11](https://github.com/unjs/unwasm/commit/deace11))

### ❤️ Contributors

- Pooya Parsa ([@pi0](http://github.com/pi0))

## v0.3.0

[compare changes](https://github.com/unjs/unwasm/compare/v0.2.0...v0.3.0)

### 🚀 Enhancements

- ⚠️ Parse wasm modules ([a7d1783](https://github.com/unjs/unwasm/commit/a7d1783))

### 📦 Build

- **plugin:** Expose both named and default exports ([4548ebf](https://github.com/unjs/unwasm/commit/4548ebf))

### 🏡 Chore

- Update readme ([bbf5e45](https://github.com/unjs/unwasm/commit/bbf5e45))
- Update docs ([2d80fdc](https://github.com/unjs/unwasm/commit/2d80fdc))

#### ⚠️ Breaking Changes

- ⚠️ Parse wasm modules ([a7d1783](https://github.com/unjs/unwasm/commit/a7d1783))

### ❤️ Contributors

- Pooya Parsa ([@pi0](http://github.com/pi0))

## v0.2.0

[compare changes](https://github.com/unjs/unwasm/compare/v0.1.0...v0.2.0)

### 🚀 Enhancements

- ⚠️ Support custom init ([6861425](https://github.com/unjs/unwasm/commit/6861425))
- Expose `unwasm/examples` ([04127bf](https://github.com/unjs/unwasm/commit/04127bf))

### 💅 Refactors

- Readable code and esm tests against miniflare ([d03a1cb](https://github.com/unjs/unwasm/commit/d03a1cb))

### 🏡 Chore

- **release:** V0.1.0 ([4912c48](https://github.com/unjs/unwasm/commit/4912c48))
- Update readme ([fea5f27](https://github.com/unjs/unwasm/commit/fea5f27))
- Eslint ignore `$init` import ([9673e5c](https://github.com/unjs/unwasm/commit/9673e5c))
- Update readme ([e1e49a1](https://github.com/unjs/unwasm/commit/e1e49a1))
- Update readme ([77f9f4f](https://github.com/unjs/unwasm/commit/77f9f4f))

#### ⚠️ Breaking Changes

- ⚠️ Support custom init ([6861425](https://github.com/unjs/unwasm/commit/6861425))

### ❤️ Contributors

- Pooya Parsa ([@pi0](http://github.com/pi0))

## v0.1.0

[compare changes](https://github.com/unjs/unwasm/compare/v0.0.1...v0.1.0)

## v0.0.1

### 💅 Refactors

- Rename plugin options export ([f5daa65](https://github.com/unjs/unwasm/commit/f5daa65))

### 🏡 Chore

- Update readme ([0073bfd](https://github.com/unjs/unwasm/commit/0073bfd))
- Add .tmp to prettierignore ([5183edc](https://github.com/unjs/unwasm/commit/5183edc))

### ❤️ Contributors

- Pooya Parsa ([@pi0](http://github.com/pi0))
