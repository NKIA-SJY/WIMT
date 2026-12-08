// Production (shipped) packages must match the strict allow-list; dev-only get extra exceptions.
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { execSync } from 'node:child_process'

const ALLOWED = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD', 'OFL-1.1', 'CC0-1.0'])
// Dev/build-only extras: tools that are not distributed.
const DEV_ALLOWED = new Set([...ALLOWED, 'MPL-2.0', 'LGPL-3.0-or-later'])
// Per-package dev-only exceptions (permissive variants).
const DEV_EXCEPTIONS = new Map([
  ['@csstools/color-helpers', 'MIT-0, via jsdom'],
  ['@csstools/css-syntax-patches-for-csstree', 'MIT-0, via jsdom'],
  ['lru-cache', 'BlueOak-1.0.0, via jsdom'],
])

const norm = (l) => {
  if (!l) return null
  if (typeof l === 'string') return l
  if (Array.isArray(l)) return l.map(norm).join(' OR ')
  return l.type ?? null // legacy {type, url}
}
// "(MIT OR Apache-2.0)" passes if any OR branch is fully allowed; AND needs all.
const ok = (expr, allowed) =>
  expr.replace(/[()]/g, ' ').split(/\s+OR\s+/i)
    .some((alt) => alt.split(/\s+AND\s+/i).every((id) => allowed.has(id.trim().replace(/\+$/, ''))))

// name@version of everything reachable from workspaces' dependencies
const prod = new Set()
const collect = (deps) => {
  for (const [name, d] of Object.entries(deps ?? {})) {
    if (d.version && !d.extraneous) prod.add(`${name}@${d.version}`)
    collect(d.dependencies)
  }
}
collect(JSON.parse(execSync('npm ls --omit=dev --all --json', { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] })).dependencies)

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
const devNote = []
let nProd = 0, nDev = 0
for (const [id, lic] of pkgs) {
  const name = id.slice(0, id.lastIndexOf('@'))
  if (prod.has(id)) {
    nProd++
    if (!lic || !ok(lic, ALLOWED)) bad.push(`[production] ${id}: ${lic ?? '(missing license)'}`)
    continue
  }
  nDev++
  if (DEV_EXCEPTIONS.has(name)) continue
  if (!lic || !ok(lic, DEV_ALLOWED)) bad.push(`[dev] ${id}: ${lic ?? '(missing license)'}`)
  else if (!ok(lic, ALLOWED)) devNote.push(`${id}: ${lic}`)
}
if (devNote.length) console.log('dev-only, not shipped:\n  ' + devNote.join('\n  '))
if (bad.length) {
  console.error(`FAIL: ${bad.length} package(s) outside allow-list\n` + bad.join('\n'))
  process.exit(1)
}
console.log(`OK: ${nProd} production packages, ${nDev} dev packages`)
