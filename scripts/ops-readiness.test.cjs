const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { stripTypeScriptTypes } = require('node:module')
const { test } = require('node:test')

const filename = path.join(__dirname, '../apps/ops-web/app/api/opsos-control-plane/health/ready/route.ts')
const source = stripTypeScriptTypes(fs.readFileSync(filename, 'utf8'))
  .replace(/^import[\s\S]*?from\s+['"][^'"]+['"]\s*$/gm, '')
  .replace(/^export\s+/gm, '')

function load({ missing = [], authError = false, databaseError = false, throws = false, hangs = false } = {}) {
  const calls = [], timeouts = []
  const result = (error) => hangs ? new Promise(() => {}) : Promise.resolve({ error })
  const context = {
    NextResponse: { json: (body, options) => ({ body, ...options }) },
    getMissingSupabaseServerEnv: () => missing,
    createServiceClient: async () => {
      calls.push('client')
      if (throws) throw Error('fixture-private-detail')
      return {
        auth: { admin: { listUsers: (options) => { calls.push({ auth: options }); return result(authError ? Error('fixture-private-detail') : null) } } },
        from: (table) => ({ select: (column) => ({ limit: (limit) => { calls.push({ table, column, limit }); return result(databaseError ? Error('fixture-private-detail') : null) } }) }),
      }
    },
    setTimeout: (fn, ms) => { timeouts.push(ms); return setTimeout(fn, Math.min(ms, 15)) },
    clearTimeout,
  }
  vm.runInNewContext(source + '\n;globalThis.handler = GET', context)
  return { get: context.handler, calls, timeouts }
}

test('readiness returns 200 only when configuration, Auth, and database checks pass', async () => {
  const fixture = load()
  const response = await fixture.get()
  assert.equal(response.status, 200)
  assert.equal(response.body.ok, true)
  assert.equal(response.body.service, 'angelcare-saas-ops')
  assert.ok(fixture.calls.some(call => call.table === 'email_os_core_provider_profiles' && call.column === 'id' && call.limit === 1))
  assert.match(response.headers['Cache-Control'], /no-store/)
})

test('missing configuration returns 503 without making dependency calls', async () => {
  const fixture = load({ missing: ['SUPABASE_SERVICE_ROLE_KEY'] })
  const response = await fixture.get()
  assert.equal(response.status, 503)
  assert.equal(response.body.checks.configuration.ok, false)
  assert.equal(fixture.calls.length, 0)
})

for (const dependency of ['authError', 'databaseError', 'throws', 'hangs']) {
  test(`${dependency} returns 503 and does not disclose dependency errors`, async () => {
    const fixture = load({ [dependency]: true })
    const response = await fixture.get()
    assert.equal(response.status, 503)
    assert.equal(response.body.ok, false)
    assert.ok(!JSON.stringify(response).includes('fixture-private-detail'))
    if (dependency === 'hangs') assert.deepEqual(fixture.timeouts, [5000, 5000])
  })
}
