const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { stripTypeScriptTypes } = require('node:module')
const { test } = require('node:test')

const root = path.resolve(__dirname, '..')
const smtpHost = 'smtp-auth.angelcarehub.ma'
const popHost = 'pop.angelcarehub.ma'

// Execute the repository functions with isolated environment/DB fixtures.
// Import removal keeps these tests offline and avoids loading application services.
function load(relative, names, env = {}, globals = {}) {
  const file = path.join(root, relative)
  let code = fs.readFileSync(file, 'utf8')
  if (file.endsWith('.ts')) code = stripTypeScriptTypes(code)
  code = code.replace(/^import[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, '')
    .replace(/^export\s+/gm, '')
  const context = { process: { env }, ...globals }
  vm.runInNewContext(`${code}\n;globalThis.result = { ${names.join(', ')} };`, context, { filename: relative })
  return context.result
}

for (const app of ['ops-web', 'marketplace-web']) {
  const base = `apps/${app}`
  test(`${app}: personalized defaults and mailbox/global precedence`, () => {
    const { listEmailOSMultiMailboxes } = load(`${base}/lib/email-os-core/multi-mailbox-resolver.ts`, ['listEmailOSMultiMailboxes'], {
      SUPPORTS_EMAIL: 'supports@example.test', SUPPORTS_PASSWORD: 'fixture-only',
    })
    const first = listEmailOSMultiMailboxes()[0]
    assert.equal(first.smtp.host, smtpHost)
    assert.equal(first.incoming.host, popHost)
    assert.equal(first.smtp.port, 587)
    assert.equal(first.incoming.port, 110)
    assert.equal(first.smtp.secure, false)
    assert.equal(first.incoming.secure, false)
    const { listEmailOSMultiMailboxes: configured } = load(`${base}/lib/email-os-core/multi-mailbox-resolver.ts`, ['listEmailOSMultiMailboxes'], {
      SUPPORTS_EMAIL: 'supports@example.test', SUPPORTS_PASSWORD: 'fixture-only',
      OPS_EMAIL: 'ops@example.test', OPS_PASSWORD: 'fixture-only',
      GLOBAL_SMTP_HOST: 'smtp.global.example.test', GLOBAL_POP_HOST: 'pop.global.example.test',
      EMAIL_OS_SMTP_HOST: 'smtp.secondary.example.test', EMAIL_OS_POP_HOST: 'pop.secondary.example.test',
      SUPPORTS_SMTP_HOST: 'smtp.mailbox.example.test', SUPPORTS_POP_HOST: 'pop.mailbox.example.test',
    })
    assert.equal(configured()[0].smtp.host, 'smtp.mailbox.example.test')
    assert.equal(configured()[0].incoming.host, 'pop.mailbox.example.test')
    assert.equal(configured()[1].smtp.host, 'smtp.global.example.test')
    assert.equal(configured()[1].incoming.host, 'pop.global.example.test')
  })

  test(`${app}: database provider remains authoritative`, () => {
    const { buildResolvedMailboxFromDb } = load(`${base}/lib/email-os-core/multi-mailbox-resolver.ts`, ['buildResolvedMailboxFromDb'], {
      GLOBAL_SMTP_HOST: 'smtp.env.example.test', GLOBAL_POP_HOST: 'pop.env.example.test',
    })
    const resolved = buildResolvedMailboxFromDb({
      id: 'cred_fixture', mailbox_id: 'mbx_fixture', email_address: 'supports@example.test',
      username: 'supports@example.test', password_ref: 'fixture-only', status: 'active',
    }, {
      id: 'provider_fixture', smtp_host: 'smtp.db.example.test', imap_host: popHost,
      smtp_port: 587, imap_port: 110, smtp_secure: false, imap_secure: false,
      provider_key: 'menara', provider_mode: 'smtp_imap',
    }, {})
    assert.equal(resolved.smtp.host, 'smtp.db.example.test')
    assert.equal(resolved.incoming.host, popHost)
    assert.equal(resolved.smtp.user, 'supports@example.test')
    assert.equal(resolved.smtp.pass, 'fixture-only')
    assert.equal(resolved.incoming.pass, 'fixture-only')
  })

  test(`${app}: storage bridge preserves configured Menara and other-provider hosts`, () => {
    const { bridgeIncoming } = load(`${base}/lib/opsos/storage-lifecycle.ts`, ['bridgeIncoming'])
    for (const host of [popHost, 'pop.custom.example.test']) {
      const result = bridgeIncoming({ incoming: { host, port: 110, secure: false }, provider: { providerKey: 'menara' } })
      assert.equal(result.host, host)
      assert.equal(result.port, 110)
      assert.equal(result.secure, false)
    }
    const result = bridgeIncoming({ incoming: { host: 'pop.other.example.test', port: 995, secure: true } })
    assert.equal(result.host, 'pop.other.example.test')
    assert.equal(result.port, 995)
    assert.equal(result.secure, true)
  })

  test(`${app}: native bridge defaults and environment precedence`, () => {
    const source = fs.readFileSync(path.join(root, base, 'bridge/windows-email-bridge/server.js'), 'utf8')
    const functionSource = source.match(/function getDefaultSmtpConfig\(\) \{[\s\S]*?\n\}/)[0]
    function config(env) {
      const context = { process: { env }, clean: (value) => String(value || '').trim() }
      vm.runInNewContext(`${functionSource}\n;globalThis.result = getDefaultSmtpConfig();`, context)
      return context.result
    }
    assert.equal(config({}).host, smtpHost)
    assert.equal(config({ EMAIL_OS_SMTP_HOST: 'smtp.email-os.example.test' }).host, 'smtp.email-os.example.test')
    const resolved = config({
      DEFAULT_SMTP_HOST: 'smtp.native.example.test', EMAIL_OS_SMTP_HOST: 'smtp.email-os.example.test',
      DEFAULT_SMTP_PORT: '2525', DEFAULT_SMTP_SECURE: 'false',
      DEFAULT_SMTP_USER: 'supports@example.test', DEFAULT_SMTP_PASS: 'fixture-only',
    })
    assert.equal(resolved.host, 'smtp.native.example.test')
    assert.equal(resolved.port, 2525)
    assert.equal(resolved.secure, false)
    assert.equal(resolved.user, 'supports@example.test')
    assert.equal(resolved.pass, 'fixture-only')
  })
}

test('OPS sync preserves personalized/custom incoming host even for smtp_imap providers', () => {
  const { resolveBridgeIncoming } = load('apps/ops-web/app/api/email-os/sync/route.ts', ['resolveBridgeIncoming'])
  for (const provider of [{ providerKey: 'menara' }, { providerMode: 'smtp_imap' }, {}]) {
    for (const host of [popHost, 'pop.custom.example.test']) {
      const result = resolveBridgeIncoming({ incoming: { host, port: 110, secure: false }, provider })
      assert.equal(result.host, host)
      assert.equal(result.port, 110)
      assert.equal(result.secure, false)
    }
  }
})
