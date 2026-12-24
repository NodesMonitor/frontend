import { useState, useRef, useEffect, useCallback } from 'react'
import { api } from '../../shared/api/client'
import { type Snapshot, type Group, type Machine, type NodeInfo } from './model'

export function useFleet() {
  const [catalog, setCatalog] = useState<{ nodes: NodeInfo[]; groups: Group[] }>()
  const [frames, setFrames] = useState<Record<string, Snapshot>>({})
  const [connection, setConnection] = useState<'loading' | 'ready' | 'lost'>('loading')
  const [error, setError] = useState('')
  const sequence = useRef(0)
  const refresh = useCallback(async () => {
    const number = ++sequence.current
    try {
      const [nodes, groups] = await Promise.all([
        api<NodeInfo[]>('/api/nodes'),
        api<Group[]>('/api/groups'),
      ])
      if (number === sequence.current) {
        setCatalog({ nodes, groups })
        setError('')
      }
    } catch {
      if (number === sequence.current) setError('Не удалось обновить список серверов и групп.')
    }
  }, [])
  useEffect(() => {
    let stopped = false,
      socket: WebSocket,
      retry: number,
      watchdog: number
    const arm = () => {
      clearTimeout(watchdog)
      watchdog = window.setTimeout(() => socket.close(), 18000)
    }
    const open = () => {
      socket = new WebSocket('/ws/fleet')
      arm()
      socket.onmessage = (e) => {
        if (stopped) return
        arm()
        setFrames(JSON.parse(e.data))
        setConnection('ready')
      }
      socket.onclose = () => {
        clearTimeout(watchdog)
        if (stopped) return
        setConnection('lost')
        retry = window.setTimeout(() => {
          refresh()
          open()
        }, 4000)
      }
    }
    refresh()
    open()
    const poll = window.setInterval(refresh, 30000)
    return () => {
      stopped = true
      clearInterval(poll)
      clearTimeout(retry)
      clearTimeout(watchdog)
      socket.close()
    }
  }, [refresh])
  const nodes: Machine[] = (catalog?.nodes || []).map((node) => {
    const frame = frames[node.id]
    const status =
      connection !== 'ready'
        ? 'unknown'
        : (frame?.status ?? (node.enrolled_at ? 'unknown' : 'waiting'))
    return {
      ...node,
      ...frame,
      status,
      sample: frame?.sample ?? null,
      received_at: frame?.received_at ?? null,
    }
  })
  return { nodes, groups: catalog?.groups || [], refresh, error, connection, loaded: !!catalog }
}
