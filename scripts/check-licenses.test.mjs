import assert from 'node:assert/strict'
import { ok, norm } from './check-licenses.mjs'

const A = new Set(['MIT', 'ISC', 'Apache-2.0'])
const t = (lic) => ok(norm(lic), A)
assert.equal(t('MIT'), true)
assert.equal(t('(MIT OR ISC)'), true)
assert.equal(t('MIT AND GPL-3.0'), false)
assert.equal(t('(MIT OR ISC) AND GPL-3.0'), false)
assert.equal(t('(MIT OR GPL-3.0) AND ISC'), true)
assert.equal(t('GPL-3.0 OR MIT AND ISC'), true)
assert.equal(t('MIT WITH Classpath-exception-2.0'), false)
assert.equal(t('(MIT'), false)
assert.equal(t('MIT OR'), false)
assert.equal(t(['MIT', 'GPL-3.0']), true)
assert.equal(t({ type: 'MIT' }), true)
assert.equal(t(''), false)
assert.equal(t(undefined), false)
console.log('check-licenses tests passed')
