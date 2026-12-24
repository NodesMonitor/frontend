import { useEffect, useState } from 'react'
import { api } from '../api/client'

// Stop pending requests on node/period change. No overlapping refreshes.
export function useSeries<T>(url: string, revision?: string | null, interval = 60000) {
  const [result, setResult] = useState<{ url: string; data?: T; failed?: boolean }>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    let timer: number
    async function load() {
      try {
        const data = await api<T>(url, undefined, controller.signal)
        if (!controller.signal.aborted) setResult({ url, data })
      } catch {
        if (!controller.signal.aborted) setResult({ url, failed: true })
      }
      if (!controller.signal.aborted) timer = window.setTimeout(load, interval)
    }
    load()
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [url, revision, attempt, interval])
  return {
    ...(result?.url === url ? result : {}),
    retry: () => {
      setResult(undefined)
      retry((n) => n + 1)
    },
  }
}
