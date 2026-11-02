import {
  getImportPath,
  UMWASM_HELPERS_ID,
  UNWASM_EXTERNAL_PREFIX,
  WasmAsset,
  UnwasmPluginOptions,
  gzip,
} from "../shared";
import { getWasmImports } from "./imports";
import { inlineHelpers } from "./utils";

/* Generate the binding code for the wasm module */
export function getWasmESMBinding(asset: WasmAsset, opts: UnwasmPluginOptions) {
  const autoImports = getWasmImports(asset, opts);

  const instantiateCode: string = opts.esmImport
    ? getESMImportInstantiate(asset, autoImports.code, opts)
    : opts.compress
      ? getGzipBase64Instantiate(asset, autoImports.code)
      : getBase64Instantiate(asset, autoImports.code);

  return opts.lazy !== true && autoImports.resolved
    ? getExports(asset, instantiateCode, opts)
    : getLazyExports(asset, instantiateCode, opts);
}

/** Generate WebAssembly.Module binding for compatibility */
export function getWasmModuleBinding(asset: WasmAsset, opts: UnwasmPluginOptions) {
  return opts.esmImport
    ? /* js */ `
const _mod = ${opts.lazy === true ? "" : `await`} import(${getImportSpecifier(asset, opts)}).then(r => r.default || r);
export default _mod;
  `
    : /* js */ `
import { base64ToUint8Array } from "${UMWASM_HELPERS_ID}";
const _data = base64ToUint8Array("${asset.source.toString("base64")}");
const _mod = new WebAssembly.Module(_data);
export default _mod;
  `;
}

/** String literal to import the `.wasm` file from: the user defined path, or a placeholder rewritten at bundle time */
function getImportSpecifier(asset: WasmAsset, opts: UnwasmPluginOptions) {
  const path = getImportPath(asset.id, opts);
  return path === undefined ? `"${UNWASM_EXTERNAL_PREFIX}${asset.name}"` : JSON.stringify(path);
}

/** Get the code to instantiate module with direct import */
function getESMImportInstantiate(asset: WasmAsset, importsCode: string, opts: UnwasmPluginOptions) {
  return /* js */ `
${importsCode}

async function _instantiate(imports = _imports) {
const _mod = await import(${getImportSpecifier(asset, opts)}).then(r => r.default || r);
return WebAssembly.instantiate(_mod, imports)
}
  `;
}

/** Get the code to instantiate module from inlined base64 data */
function getBase64Instantiate(asset: WasmAsset, importsCode: string) {
  return /* js */ `
import { base64ToUint8Array } from "${UMWASM_HELPERS_ID}";

${importsCode}

function _instantiate(imports = _imports) {
  const _data = base64ToUint8Array("${asset.source.toString("base64")}")
  return WebAssembly.instantiate(_data, imports)  }
  `;
}

/**
 * With a custom import path, the binding may be loaded by a runtime instead of a
 * bundler, and workerd cuts an import specifier at `\0`: do not import the helpers.
 */
function getHelper(name: keyof typeof inlineHelpers, opts: UnwasmPluginOptions) {
  return opts.esmImport && opts.esmImportPath
    ? inlineHelpers[name]
    : `import { ${name} } from "${UMWASM_HELPERS_ID}";`;
}

/** Get the code to instantiate module from inlined, gzip-compressed base64 data */
function getGzipBase64Instantiate(asset: WasmAsset, importsCode: string) {
  return /* js */ `
import { base64ToUint8Array, gunzip } from "${UMWASM_HELPERS_ID}";

${importsCode}

function _instantiate(imports = _imports) {
  const _dataPromise = gunzip(base64ToUint8Array("${gzip(asset.source).toString("base64")}"))
  return _dataPromise.then((_data) => WebAssembly.instantiate(_data, imports))  }
  `;
}

/** Get the exports code with top level await support */
function getExports(asset: WasmAsset, instantiateCode: string, opts: UnwasmPluginOptions) {
  return /* js */ `
${getHelper("getExports", opts)}

${instantiateCode}

const $exports = getExports(await _instantiate());

${asset.exports.map((name) => `export const ${name} = $exports.${name};`).join("\n")}

const defaultExport = () => $exports;
${asset.exports.map((name) => `defaultExport["${name}"] = $exports.${name};`).join("\n")}
export default defaultExport;
      `;
}

/** Proxied exports when imports are needed or we can't have top-level await */
function getLazyExports(asset: WasmAsset, instantiateCode: string, opts: UnwasmPluginOptions) {
  return /* js */ `
${getHelper("createLazyWasmModule", opts)}

${instantiateCode}

const _mod = createLazyWasmModule(_instantiate);

${asset.exports.map((name) => `export const ${name} = _mod.${name};`).join("\n")}

export default _mod;
      `;
}
