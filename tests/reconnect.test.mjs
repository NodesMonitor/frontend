import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('после отзыва ключа доступны переподключение и новая установка даже с историей', async (t) => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: () => null },
  })
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { Credentials } = await vite.ssrLoadModule('/src/features/updates/Credentials.tsx')
  const { Details } = await vite.ssrLoadModule('/src/pages/servers/Details.tsx')
  const { Editor } = await vite.ssrLoadModule('/src/features/management/Editor.tsx')
  const node = {
    id: 'existing', name: 'Existing', status: 'offline', enrolled_at: null, token_active: true,
    sample: { measured_unix_ms: 1000, agent_version: '0.4.2', helper_version: '0.4.2' },
  }
  const render = (component) => renderToStaticMarkup(createElement(component, { node }))
  assert.match(render(Credentials), /Переподключить/)
  assert.doesNotMatch(render(Credentials), /Заменить ключ/)
  assert.match(render(Details), /Выпустить новый токен установки/)
  assert.match(render(Details), /Отозвать токен/)
  const enrollment = { reconnect: true, endpoint: 'agent.test:443', token: 'test' }
  const modal = { kind: 'token', enrollment }
  const html = renderToStaticMarkup(createElement(Editor, { modal }))
  assert.match(html, /Переподключение агента/)
  assert.match(html, /agent.test:443 --rotate/)
  node.enrolled_at = new Date().toISOString()
  assert.match(render(Credentials), /Заменить ключ/)
  assert.doesNotMatch(render(Credentials), /Переподключить/)
  assert.doesNotMatch(render(Details), /Выпустить новый токен установки/)
})
