import { useState, useEffect } from 'react'
import { type Filter } from '../entities/fleet/model'
import { pages, route, type Page } from './navigation'

export function useNavigation() {
  const [{ page, id }, setRoute] = useState(route)
  const [filter, setFilter] = useState<Filter>({})
  const [commands, search] = useState(false)
  const [more, setMore] = useState(false)
  useEffect(() => {
    const sync = () => {
      setRoute(route())
      setMore(false)
      search(false)
    }
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyK') {
        e.preventDefault()
        if (!document.querySelector('dialog[open]')) search(true)
      }
    }
    window.addEventListener('keydown', keys)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('keydown', keys)
    }
  }, [])
  useEffect(() => {
    document.title = pages[page][0] + ' · NodeMonitor'
  }, [page])
  function go(p: Page, node = '') {
    search(false)
    setMore(false)
    location.hash = p + (node ? '/' + node : '')
  }
  function browse(f: Filter = {}, node = '') {
    setFilter(f)
    go('servers', node)
  }
  function open(node: string) {
    browse({}, node)
  }
  return { page, id, go, browse, open, filter, setFilter, commands, search, more, setMore }
}
