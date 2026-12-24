import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const cache = new Map();

/** Loads a TypeScript source file from /src for unit tests (resolves "@/..." imports). No bundler needed. */
export function loadTs(relativePath, { fresh = false } = {}) {
  const file = path.resolve(root, relativePath);
  if (!fresh && cache.has(file)) return cache.get(file).exports;
  const source = fs.readFileSync(file, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  });
  const mod = { exports: {} };
  if (!fresh) cache.set(file, mod);
  const localRequire = (id) => {
    if (id.startsWith('@/')) return loadTs(`src/${id.slice(2)}.ts`, { fresh });
    if (id.startsWith('./') || id.startsWith('../')) {
      const target = path.resolve(path.dirname(file), `${id}.ts`);
      if (fs.existsSync(target)) return loadTs(path.relative(root, target), { fresh });
    }
    return require(id);
  };
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, localRequire);
  return mod.exports;
}
