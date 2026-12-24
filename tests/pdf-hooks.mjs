// Node 26 strips plain TypeScript natively, but not JSX. The PDF feature imports the shared `src/language.tsx`, which is
// JSX and may itself import other extensionless modules, so this hook mirrors Vite for `src/`: it resolves relative
// specifiers without an extension and compiles `.tsx` with the same OXC transform Vite ships (a transitive dependency).
import { createRequire, registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const sources = new URL('../src/', import.meta.url).href;
const resolveFile = base => ['.ts', '.tsx'].map(ext => base + ext).find(candidate => existsSync(fileURLToPath(candidate)));
let transformSync;

registerHooks({
  resolve(specifier, context, nextResolve) {
    const parent = context.parentURL ?? '';
    if (parent.startsWith(sources) && /^\.\.?\//.test(specifier) && !/\.[a-z]+$/i.test(specifier)) {
      const found = resolveFile(new URL(specifier, parent).href);
      if (found) return nextResolve(found, context);
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (!url.startsWith(sources) || !/\.tsx$/.test(url)) return nextLoad(url, context);
    transformSync ??= createRequire(createRequire(import.meta.url).resolve('vite'))('rolldown/experimental').transformSync;
    const { code, errors } = transformSync(fileURLToPath(url), readFileSync(fileURLToPath(url), 'utf8'), { lang: 'tsx', jsx: { runtime: 'automatic' } });
    if (errors?.length) throw new Error(errors.map(error => error.message).join('\n'));
    return { format: 'module', shortCircuit: true, source: code };
  },
});
