import test from 'node:test'
import assert from 'node:assert/strict'
import { draft, prepare, dnsChallenge, baseDomain, suggestDomain, validDomain } from '../src/pages/applications/model.ts'

test('стабильный поддомен ноды, отдельные настройки проекта и установки', () => {
  const first = '6ec7d211-e881-44e1-a35d-b381329ee04a'
  const second = 'be1f8c8c-f847-43d1-8948-a1e9f6a41b5c'
  const domain = suggestDomain(' Lab.Example.org. ', first)
  assert.match(domain, /^[a-z]+\d{9}\.lab\.example\.org$/)
  assert.equal(domain, suggestDomain('lab.example.org', first))
  assert.notEqual(domain, suggestDomain('lab.example.org', second))
  assert.equal(suggestDomain('', first), '')
  assert.equal(baseDomain(' Example.Org. '), 'example.org')
  const site = { ...base, site: true, email: 'me@example.org' }
  assert.equal(prepare(site, domain, false).domain, domain)
  assert.equal(prepare(base, domain, false).domain, '')
  assert.equal(prepare(site, 'manual.example.org', false).domain, 'manual.example.org')
  for (const bad of ['https://example.org', 'a-.org', '*.example.org', 'a.'.repeat(118) + 'io']) {
    assert.throws(() => baseDomain(bad))
    assert.equal(suggestDomain(bad, first), '')
  }
  assert.ok(validDomain(suggestDomain('a.'.repeat(117) + 'com', first)))
})

test('Cloudflare подтверждает домен через DNS, HTTP доступен отдельно', () => {
  assert.equal(dnsChallenge({ cloudflare: true, acme: 'auto' }), true)
  assert.equal(dnsChallenge({ cloudflare: true, acme: 'http-01' }), false)
  assert.equal(dnsChallenge({ cloudflare: false, acme: 'auto' }), false)
  const site = { ...base, site: true, email: 'me@example.org', acme: 'dns-01' }
  assert.throws(() => prepare(site, 'node.example.org', false))
  const plan = prepare({ ...site, cloudflare: true }, 'node.example.org', false)
  assert.equal(plan.settings.http, true)
  assert.equal(plan.settings.acme, 'dns-01')
  const legacy = { ...plan.settings, cloudflare: false }
  delete legacy.acme
  assert.equal(dnsChallenge(draft(legacy)), true)
  assert.equal(dnsChallenge(draft({ ...legacy, acme: 'http-01' })), false)
})

const base = draft({
  panel_ip: '192.0.2.10',
  api_port: 2222,
  tcp: [443],
  udp: [],
  http: true,
  ipv6: false,
  restrict_userns: false,
  site: false,
  transport: 'reality',
  email: '',
  cloudflare: false,
})

test('проект не сохраняет домен, UDP включается отдельно', () => {
  const plan = prepare({ ...base, site: true, email: 'me@example.org' }, 'node.example.org', true)
  assert.equal(plan.domain, '')
  assert.deepEqual(plan.settings.udp, [])
  assert.deepEqual(prepare({ ...base, allowUDP: true }, '', false).settings.udp, [443])
})

test('коллизии портов и зависимые параметры сайта', () => {
  for (const tcp of ['80', '2222', '443,443', '-1', '65536', '443,'])
    assert.throws(() => prepare({ ...base, tcp }, '', false))
  for (const panel_ip of ['', '0.0.0.0', '127.0.0.1', 'host'])
    assert.throws(() => prepare({ ...base, panel_ip }, '', false))
  const site = { ...base, site: true, transport: 'tls', email: 'me@example.org' }
  assert.throws(() => prepare(site, '', false))
  assert.throws(() => prepare({ ...site, tcp: '443,8080' }, 'node.example.org', false))
  assert.equal(prepare(site, 'NODE.example.org', false).domain, 'node.example.org')
})
