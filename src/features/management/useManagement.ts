import { useEffect, useState } from 'react'
import { api } from '../../shared/api/client'
import { type Enrollment, type Machine } from '../../entities/fleet/model'
import { type Modal } from './Editor'

export function useManagement(
  refresh: () => Promise<void>,
  browse: () => void,
  open: (id: string) => void,
) {
  const [modal, edit] = useState<Modal>()
  const [issue, message] = useState('')
  const [busy, working] = useState(false)
  useEffect(() => {
    const reset = () => {
      edit(undefined)
      message('')
    }
    window.addEventListener('hashchange', reset)
    return () => window.removeEventListener('hashchange', reset)
  }, [])
  function show(m: Modal) {
    message('')
    edit(m)
  }
  function close() {
    if (busy) return
    if (modal?.kind === 'token') open(modal.enrollment.id)
    message('')
    edit(undefined)
  }
  async function save(url: string, data: object) {
    if (busy) return
    message('')
    working(true)
    try {
      const result = await api<Enrollment | { token?: never }>(url, data)
      if (result?.token) edit({ kind: 'token', enrollment: result })
      else {
        if (modal?.kind === 'delete') browse()
        if (modal?.kind === 'edit' && modal.node) open(modal.node.id)
        edit(undefined)
      }
      await refresh()
    } catch (err) {
      message((err as Error).message)
    } finally {
      working(false)
    }
  }
  function pin(n: Machine) {
    save('/api/nodes/' + n.id + '/pin', { pinned: !n.pinned })
  }
  function action(node: Machine, kind: 'edit' | 'delete' | 'tcp' | 'pin' | 'revoke' | 'token') {
    if (kind === 'edit' || kind === 'delete' || kind === 'tcp') show({ node, kind })
    else if (kind === 'pin') pin(node)
    else {
      const endpoint = kind === 'revoke' ? 'revoke?token_only=true' : kind
      save('/api/nodes/' + node.id + '/' + endpoint, {})
    }
  }
  return { modal, show, close, save, busy, issue, message, pin, action }
}
