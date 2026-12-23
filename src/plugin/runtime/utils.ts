const GET_EXPORTS = /* js */ `function getExports(input) {
  return input?.instance?.exports || input?.exports || input;
}`;

const CREATE_LAZY_WASM_MODULE = /* js */ `function createLazyWasmModule(_instantiator) {
  const _exports = Object.create(null);
  let _loaded;
  let _promise;

  const init = (imports) => {
    if (_loaded) {
      return Promise.resolve(exportsProxy);
    }
    if (_promise) {
      return _promise;
    }
    return _promise = _instantiator(imports)
      .then(r => {
        Object.assign(_exports, getExports(r));
        _loaded = true;
        _promise = undefined;
        return exportsProxy;
      })
      .catch(error => {
        _promise = undefined;
        console.error('[wasm] [error]', error);
        throw error;
      });
  }

  const exportsProxy = new Proxy(_exports, {
    get(_, prop) {
      if (_loaded) {
        return _exports[prop];
      }
      return (...args) => {
        return _loaded
          ? _exports[prop]?.(...args)
          : init().then(() => _exports[prop]?.(...args));
      };
    },
  });


  const lazyProxy = new Proxy(() => {}, {
    get(_, prop) {
      return exportsProxy[prop];
    },
    apply(_, __, args) {
      return init(args[0])
    },
  });

  return lazyProxy;
}`;

/** Helpers to inline in a binding that cannot import the virtual helpers module */
export const inlineHelpers = {
  getExports: GET_EXPORTS,
  // Scoped: a wasm module may have an export named `getExports`
  createLazyWasmModule: `const createLazyWasmModule = (() => {
${GET_EXPORTS}

return ${CREATE_LAZY_WASM_MODULE};
})();`,
};

export function getPluginUtils() {
  // --- Shared utils for the generated code ---
  return /* js */ `
export function debug(...args) {
  console.log('[unwasm] [debug]', ...args);
}

export ${GET_EXPORTS}

export function base64ToUint8Array(str) {
  if (typeof Uint8Array.fromBase64 === "function") {
    return Uint8Array.fromBase64(str);
  }
  const data = atob(str);
  const size = data.length;
  const bytes = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    bytes[i] = data.charCodeAt(i);
  }
  return bytes;
}

export function gunzip(buf) {
  return new Response(
    new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}

export ${CREATE_LAZY_WASM_MODULE}
  `;
}
