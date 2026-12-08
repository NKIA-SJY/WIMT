// Fails (exit 1) if any installed package has a license outside the allow-list.
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const ALLOWED = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD', 'OFL-1.1', 'CC0-1.0'])
// Dev/build-only exceptions (permissive variants). Add with a reason.
const EXCEPTIONS = new Map([
  // dev-only (jsdom test env): MIT-0 permissive
  ['@csstools/color-helpers', 'MIT-0, via jsdom'],
  ['@csstools/css-syntax-patches-for-csstree', 'MIT-0, via jsdom'],
  // dev-only (jsdom test env): BlueOak-1.0.0 permissive
  ['lru-cache', 'BlueOak-1.0.0, via jsdom'],
])

const norm = (l) => {
  if (!l) return null
  if (typeof l === 'string') return l
  if (Array.isArray(l)) return l.map(norm).join(' OR ')
  return l.type ?? null // legacy {type, url}
}
// "(MIT OR Apache-2.0)" passes if any OR branch is fully allowed; AND needs all.
const ok = (expr) =>
  expr
    .replace(/[()]/g, ' ')
    .split(/\s+OR\s+/i)
    .some((alt) => alt.split(/\s+AND\s+/i).every((id) => ALLOWED.has(id.trim().replace(/\+$/, ''))))

const pkgs = new Map()
const walk = (dir) => {
  if (!existsSync(dir)) return
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue
    const p = join(dir, name)
    if (name.startsWith('@')) { walk(p); continue }
    const pj = join(p, 'package.json')
    if (!existsSync(pj)) continue
    const j = JSON.parse(readFileSync(pj, 'utf8'))
    if (!j.private) pkgs.set(`${j.name ?? name}@${j.version}`, norm(j.license ?? j.licenses))
    walk(join(p, 'node_modules'))
  }
}
walk('node_modules')

const bad = []
for (const [id, lic] of pkgs) {
  const name = id.slice(0, id.lastIndexOf('@'))
  if (EXCEPTIONS.has(name)) continue
  if (!lic || !ok(lic)) bad.push(`${id}: ${lic ?? '(missing license)'}`)
}
if (bad.length) {
  console.error(`FAIL: ${bad.length} package(s) outside allow-list\n` + bad.join('\n'))
  process.exit(1)
}
console.log(`OK: ${pkgs.size} packages, all allowed`)
