import { useState, useEffect, useRef, type ReactNode } from 'react'
import { Check, Copy, X, Star } from 'lucide-react'
import { statuses, type Status, type Machine } from './model'

export function Dialog({ children, close }: { children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
    ref.current?.querySelector<HTMLInputElement>('input:not([readonly])')?.focus()
  }, [])
  return (
    <dialog ref={ref} onCancel={close} aria-labelledby="modal-heading">
      <button className="icon close" aria-label="Закрыть" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  )
}

export function CopyValue({ value, secret = false }: { value: string; secret?: boolean }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="copy">
      <input
        aria-label={secret ? 'Токен' : 'Команда'}
        type={secret ? 'password' : 'text'}
        readOnly
        value={value}
        onFocus={(e) => e.target.select()}
      />
      <button
        className="icon"
        aria-label="Копировать"
        onClick={async () => {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
      >
        {copied ? <Check /> : <Copy />}
      </button>
    </div>
  )
}

export function Badge({ status }: { status: Status }) {
  return <span className={'badge ' + status}>{statuses[status]}</span>
}
export function Favorite({ node, toggle }: { node: Machine; toggle: () => void }) {
  const title = node.pinned ? 'Открепить сервер' : 'Закрепить сервер'
  return (
    <button
      className={'icon star ' + (node.pinned ? 'pinned' : '')}
      aria-label={title}
      aria-pressed={node.pinned}
      title={title}
      onClick={toggle}
    >
      <Star fill={node.pinned ? 'currentColor' : 'none'} />
    </button>
  )
}
