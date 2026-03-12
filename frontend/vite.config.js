import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const SAFE_GET_RAW_TAG_SOURCE = `
var Symbol = require('./_Symbol');
var objectProto = Object.prototype;
var hasOwnProperty = objectProto.hasOwnProperty;
var nativeObjectToString = objectProto.toString;
var symToStringTag = Symbol ? Symbol.toStringTag : undefined;

function canAssignToStringTag(value) {
  if (!symToStringTag || value == null) return false;

  var desc = Object.getOwnPropertyDescriptor(value, symToStringTag);
  if (desc) {
    return !!desc.writable || !!desc.set;
  }

  var proto = Object.getPrototypeOf(value);
  while (proto) {
    var pdesc = Object.getOwnPropertyDescriptor(proto, symToStringTag);
    if (pdesc) {
      return !!pdesc.writable || !!pdesc.set;
    }
    proto = Object.getPrototypeOf(proto);
  }

  return true;
}

function getRawTag(value) {
  var isOwn = hasOwnProperty.call(value, symToStringTag),
      tag = value[symToStringTag],
      unmasked = false;

  if (canAssignToStringTag(value)) {
    try {
      value[symToStringTag] = undefined;
      unmasked = true;
    } catch (e) {}
  }

  var result = nativeObjectToString.call(value);
  if (unmasked) {
    if (isOwn) {
      try {
        value[symToStringTag] = tag;
      } catch (e) {}
    } else {
      try {
        delete value[symToStringTag];
      } catch (e) {}
    }
  }
  return result;
}

module.exports = getRawTag;
`;

function patchLodashGetRawTag() {
  const filter = /[\\/]lodash[\\/]_getRawTag\\.js$/;
  return {
    name: 'patch-lodash-getrawtag',
    enforce: 'pre',
    load(id) {
      if (filter.test(id)) {
        return SAFE_GET_RAW_TAG_SOURCE;
      }
      return null;
    },
  };
}

function patchLodashGetRawTagEsbuild() {
  const filter = /[\\/]lodash[\\/]_getRawTag\\.js$/;
  return {
    name: 'patch-lodash-getrawtag',
    setup(build) {
      build.onLoad({ filter }, () => ({
        contents: SAFE_GET_RAW_TAG_SOURCE,
        loader: 'js',
      }));
    },
  };
}

export default defineConfig({
  cacheDir: 'node_modules/.vite-patched',
  plugins: [patchLodashGetRawTag(), react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'lodash/_getRawTag': path.resolve(__dirname, './src/shims/lodash_getRawTag.cjs'),
      'lodash/_getRawTag.js': path.resolve(__dirname, './src/shims/lodash_getRawTag.cjs'),
    },
  },
  optimizeDeps: {
    esbuildOptions: {
      plugins: [patchLodashGetRawTagEsbuild()],
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3003,
    strictPort: true,
    proxy: {
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:5501',
        changeOrigin: true,
      },
    },
  },
});
