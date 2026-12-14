// node lib/saas/crm-modules.test.mjs  (Node 22.18+ strips the TypeScript types)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CRM_MODULES, CRM_PRODUCTS, BASE_KEYS, normalizeSelection, productsFor, priceSelection, diffSelection,
  withoutModule, applyPriceOverrides, modulesFromProducts, lookupKeyFor,
} from './crm-modules.ts'

test('every CRM product is sold by exactly one module', () => {
  const seen = new Map()
  for (const m of CRM_MODULES) for (const p of m.products) seen.set(p, [...(seen.get(p) || []), m.key])
  const missing = CRM_PRODUCTS.filter((p) => !seen.has(p))
  assert.deepEqual(missing, [], `not sold: ${missing}`)
  const invented = [...seen.keys()].filter((p) => !CRM_PRODUCTS.includes(p))
  assert.deepEqual(invented, [], `not a CRM product: ${invented}`)
  // sms-email-templates is shared on purpose (texting and email both need it); nothing else may be.
  const doubled = [...seen].filter(([p, ks]) => ks.length > 1 && p !== 'sms-email-templates')
  assert.deepEqual(doubled, [])
})

test('module keys are unique and requirements point at real modules', () => {
  const keys = CRM_MODULES.map((m) => m.key)
  assert.equal(new Set(keys).size, keys.length)
  for (const m of CRM_MODULES) for (const r of m.requires || []) assert.ok(keys.includes(r), `${m.key} requires unknown ${r}`)
})

test('an empty pick is the base, and the base keeps the account usable', () => {
  assert.deepEqual(normalizeSelection([]), BASE_KEYS)
  for (const p of ['crm', 'calendar', 'launchpad']) assert.ok(productsFor([]).includes(p))
})

test('picking a module pulls in what it needs', () => {
  assert.ok(normalizeSelection(['missed-call']).includes('texting'))
  assert.ok(normalizeSelection(['blogs']).includes('sites'))
})

test('dropping a module drops what depends on it, never the base', () => {
  const s = normalizeSelection(['texting', 'missed-call', 'pipelines'])
  assert.deepEqual(withoutModule('texting', s), normalizeSelection(['pipelines']))
  assert.deepEqual(withoutModule('core', s), s)
})

test('invented keys are dropped, order never matters', () => {
  assert.deepEqual(normalizeSelection(['nope', 'pipelines']), normalizeSelection(['pipelines']))
  assert.deepEqual(normalizeSelection(['sites', 'pipelines']), normalizeSelection(['pipelines', 'sites']))
})

test('everything together switches on all 35 products', () => {
  assert.equal(productsFor(CRM_MODULES.map((m) => m.key)).length, CRM_PRODUCTS.length)
})

test('prices: defaults, overrides from settings, bad values ignored', () => {
  const all = priceSelection(CRM_MODULES.map((m) => m.key))
  assert.equal(all.monthlyCents, CRM_MODULES.reduce((s, m) => s + m.priceCents, 0))
  const p = applyPriceOverrides('{"core": 1200, "texting": "abc", "ghost": 5, "sites": -1}')
  assert.equal(p.get('core'), 1200)
  assert.equal(p.get('texting'), 700)
  assert.equal(p.has('ghost'), false)
  assert.equal(p.get('sites'), 900)
})

test('a downgrade names the products it hides', () => {
  const d = diffSelection(['sites', 'blogs'], [])
  assert.deepEqual(d.removing, ['sites', 'blogs'])
  assert.ok(d.productsOff.includes('funnels') && d.productsOff.includes('blogs'))
  assert.deepEqual(d.productsOn, [])
})

test('reading products back gives the modules that are fully on', () => {
  assert.deepEqual(modulesFromProducts(productsFor(['pipelines', 'forms'])), normalizeSelection(['pipelines', 'forms']))
  assert.deepEqual(modulesFromProducts(['crm', 'calendar', 'launchpad', 'all-reports', 'funnels']), BASE_KEYS)
})

test('lookup keys change with the price', () => {
  assert.equal(lookupKeyFor('missed-call', 300), '0ncore_module_missed_call_v300')
  assert.notEqual(lookupKeyFor('core', 900), lookupKeyFor('core', 1200))
})

import { reachesTier, TIER_ONLY_FEATURES, AI_FEATURES, MODULE_RUNS_PER_MONTH } from './crm-modules.ts'

test('a full pick reaches Pro, a small one does not', () => {
  const pro = { priceCents: 9700 }
  assert.equal(reachesTier(priceSelection(CRM_MODULES.map((m) => m.key)).monthlyCents, pro), true)
  assert.equal(reachesTier(priceSelection(['texting', 'pipelines']).monthlyCents, pro), false)
})

test('tier-only and AI features are plan features, never sold as module products', () => {
  const sold = new Set(CRM_MODULES.flatMap((m) => m.products))
  for (const f of [...TIER_ONLY_FEATURES, ...AI_FEATURES]) assert.equal(sold.has(f), false, f)
  assert.equal(MODULE_RUNS_PER_MONTH, 100)
})

test('every module has its own icon', () => {
  const icons = CRM_MODULES.map((m) => m.icon)
  assert.ok(icons.every((i) => /^[A-Z][A-Za-z]+$/.test(i)))
  assert.equal(new Set(icons).size, icons.length)
})
