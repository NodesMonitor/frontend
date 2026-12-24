import { Server, ChevronRight } from 'lucide-react'
import { type Machine } from '../../entities/fleet/model'
import { Badge } from '../../entities/fleet/indicators'
import { Updates } from '../../features/updates/Updates'

export function Agents({ nodes, open, refresh }: { refresh: () => void; nodes: Machine[]; open: (id: string) => void }) {
  return (
    <Updates
      nodes={nodes}
      refreshNodes={refresh}
      renderNode={(n) => (
        <button className="agent" key={n.id} onClick={() => open(n.id)}>
          <span>
            <Server />
            {n.name}
          </span>
          <Badge status={n.status} />
          <span>Agent {n.sample?.agent_version || '—'}</span>
          <span>Helper {n.sample?.helper_version || '—'}</span>
          <small>
            {n.received_at ? new Date(n.received_at).toLocaleString('ru') : 'Нет сигналов'}
          </small>
          <ChevronRight />
        </button>
      )}
    />
  )
}
