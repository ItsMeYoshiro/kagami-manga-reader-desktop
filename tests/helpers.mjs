import { readFileSync } from 'node:fs'
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript'

/** Load self-contained TS utility modules on Node 20 without adding a test framework. */
export async function loadUtility(path) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8')
  const javascript = transpileModule(source, {
    compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 },
  }).outputText
  return import(`data:text/javascript,${encodeURIComponent(javascript)}`)
}
