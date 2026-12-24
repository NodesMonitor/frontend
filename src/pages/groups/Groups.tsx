import { Pencil, Trash2, Folder, ChevronRight } from 'lucide-react'
import { type Machine, type Group } from '../../entities/fleet/model'

import { type Modal } from '../../features/management/Editor'

export function Groups({
  nodes,
  groups,
  edit,
  show,
}: {
  nodes: Machine[]
  groups: Group[]
  edit: (modal: Modal) => void
  show: (group: string) => void
}) {
  const ungrouped = nodes.some((n) => !n.group_name)
  return (
    <div className="group-grid">
      {!groups.length && !ungrouped && (
        <div className="surface empty">Создайте первую группу, чтобы объединить серверы.</div>
      )}
      {[...groups, ...(ungrouped ? [{ id: '', name: '' }] : [])].map((g) => {
        const members = nodes.filter((n) => n.group_name === g.name)
        return (
          <section className="surface group-card" key={g.id}>
            <div className="heading">
              <span className="glyph">
                <Folder />
              </span>
              {g.id && (
                <div className="tools">
                  <button
                    className="icon"
                    aria-label="Изменить группу"
                    onClick={() => edit({ kind: 'group', group: g })}
                  >
                    <Pencil />
                  </button>
                  <button
                    className="icon danger"
                    aria-label="Удалить группу"
                    onClick={() => edit({ kind: 'removeGroup', group: g })}
                  >
                    <Trash2 />
                  </button>
                </div>
              )}
            </div>
            <h3>{g.name || 'Без группы'}</h3>
            <button className="group-jump" disabled={!members.length} onClick={() => show(g.name)}>
              Серверов {members.length} · Online{' '}
              {members.filter((n) => n.status === 'online').length}
              <ChevronRight />
            </button>
          </section>
        )
      })}
    </div>
  )
}
