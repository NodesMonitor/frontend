import { useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { matches, type Machine } from '../entities/fleet/model'
import { Dialog } from '../shared/ui'

import { pages, type Page, all } from './navigation'

export function Commands({
  nodes,
  close,
  run,
}: {
  nodes: Machine[]
  close: () => void
  run: (p: Page | 'add', id?: string) => void
}) {
  const [q, setQ] = useState('')
  const [index, focus] = useState(0)
  const options = [
    ...nodes
      .filter((n) => matches(n, q))
      .map((n) => ({ label: n.name, note: n.ip || n.group_name, go: () => run('servers', n.id) })),
    ...[
      ...all.map((p) => ({ label: pages[p][0], note: 'Раздел', go: () => run(p) })),
      { label: 'Добавить сервер', note: 'Действие', go: () => run('add') },
    ].filter((x) => x.label.toLowerCase().includes(q.trim().toLowerCase())),
  ].slice(0, 25)
  useEffect(() => {
    document.querySelector('.command-list .chosen')?.scrollIntoView({ block: 'nearest' })
  }, [index])
  return (
    <Dialog close={close}>
      <h2 id="modal-heading">Быстрый переход</h2>
      <input
        autoFocus
        className="command-search"
        placeholder="Название, IP или команда"
        aria-label="Поиск команд"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          focus(0)
        }}
        onKeyDown={(e) => {
          if (!options.length) return
          if (e.key === 'Enter') {
            e.preventDefault()
            options[index]?.go()
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            focus((index + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length)
          }
        }}
      />
      <div className="command-list">
        {options.map((op, i) => (
          <button className={index === i ? 'chosen' : ''} key={i} onClick={op.go}>
            {op.label}
            <small>{op.note}</small>
            <ChevronRight />
          </button>
        ))}
        {!options.length && <p>Ничего не найдено</p>}
      </div>
    </Dialog>
  )
}
