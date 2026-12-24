import test from 'node:test'
import assert from 'node:assert/strict'
import { api } from '../src/shared/api/client.ts'

test('запись передаёт JSON и заголовок панели', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, '/api/nodes/test/pin')
    assert.equal(init.method, 'POST')
    assert.equal(init.headers['X-NM-Request'], '1')
    assert.equal(init.headers['Content-Type'], 'application/json')
    assert.deepEqual(JSON.parse(init.body), { pinned: true })
    return Response.json({ ok: true })
  })
  assert.deepEqual(await api('/api/nodes/test/pin', { pinned: true }), { ok: true })
})

test('отмена чтения доходит до fetch', async (t) => {
  const controller = new AbortController()
  controller.abort()
  t.mock.method(globalThis, 'fetch', async (_, init) => init.signal.throwIfAborted())
  await assert.rejects(api('/metrics/trend', undefined, controller.signal), { name: 'AbortError' })
})

test('ошибка входа не завершает сессию, ответ 401 после входа завершает её', async (t) => {
  const previous = globalThis.window
  globalThis.window = new EventTarget()
  t.after(() => {
    if (previous === undefined) delete globalThis.window
    else globalThis.window = previous
  })
  let expired = 0
  window.addEventListener('expired', () => expired++)
  t.mock.method(globalThis, 'fetch', async () => Response.json({ detail: 'Отказано' }, { status: 401 }))
  await assert.rejects(api('/api/login', {}), /Отказано/)
  assert.equal(expired, 0)
  await assert.rejects(api('/api/nodes'), /Отказано/)
  assert.equal(expired, 1)
})

test('для пустого ответа прокси показывается понятная причина ошибки', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 429 }))
  await assert.rejects(api('/api/login', {}), /Слишком много попыток/)
  fetch.mock.mockImplementation(async () => new Response(null, { status: 502 }))
  await assert.rejects(api('/api/nodes'), /Сервис недоступен/)
})
