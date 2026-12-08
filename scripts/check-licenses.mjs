// Production (shipped) packages must match the strict allow-list; dev-only get extra exceptions.
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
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

export const norm = (l) => {
  if (!l) return null
  if (typeof l === 'string') return l
  if (Array.isArray(l)) return l.map(norm).filter(Boolean).join(' OR ')
  return l.type ?? null // legacy {type, url}
}
// SPDX evaluator: parentheses, AND binds tighter than OR, "X WITH Y" is one id. Unparseable -> false (fail closed).
export const ok = (expr, allowed) => {
  if (typeof expr !== 'string') return false
  const t = expr.match(/\(|\)|[^\s()]+/g) ?? []
  let i = 0
  const bad = () => { throw new Error('parse') }
  const id = () => {
    const x = t[i++]
    if (!x || x === '(' || x === ')' || /^(AND|OR|WITH)$/i.test(x)) bad()
    if (/^WITH$/i.test(t[i] ?? '')) { i++; const e = t[i++]; if (!e || e === '(' || e === ')') bad(); return allowed.has(x + ' WITH ' + e) }
    return allowed.has(x.replace(/\+$/, ''))
  }
  const atom = () => {
    if (t[i] !== '(') return id()
    i++
    const v = or()
    if (t[i++] !== ')') bad()
    return v
  }
  const and = () => { let v = atom(); while (/^AND$/i.test(t[i] ?? '')) { i++; const r = atom(); v = v && r } return v }
  const or = () => { let v = and(); while (/^OR$/i.test(t[i] ?? '')) { i++; const r = and(); v = v || r } return v }
  try { const v = or(); return i === t.length && v } catch { return false }
}

function main() {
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

}
if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
