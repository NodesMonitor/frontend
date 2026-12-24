import { useEffect, useState } from 'react'
import { api } from '../../shared/api/client'
import { base, type Metric, type Rule, type Channel } from './model'

export function useNotifications() {
  const [model, load] = useState<{ rules: Record<Metric, Rule>; channel: Channel }>()
  const [failed, fail] = useState(false)
  const [retry, again] = useState(0)
  const [revision, refresh] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    fail(false)
    Promise.all([
      api<Record<Metric, Rule>>('/api/rules', undefined, controller.signal),
      api<Channel>(base, undefined, controller.signal),
    ])
      .then(([rules, channel]) => {
        if (!controller.signal.aborted) load({ rules, channel })
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true)
      })
    return () => controller.abort()
  }, [retry])
  return {
    model,
    failed,
    retry: () => again((n) => n + 1),
    revision,
    refresh: () => refresh((n) => n + 1),
  }
}
