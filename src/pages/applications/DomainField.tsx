import { Dices } from 'lucide-react'
import { normalizedBase, suggestDomain } from './model'

export function DomainField({
  base,
  value,
  change,
  manualDNS,
  current,
}: {
  base: string
  value: string
  change: (value: string) => void
  manualDNS: boolean
  current?: string
}) {
  const canGenerate = !!normalizedBase(base)
  const generate = () => change(suggestDomain(base, crypto.randomUUID()))
  return (
    <>
      <div className="rn-domain">
        <label>
          Домен сайта
          <input
            value={value}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="node.example.org"
            onChange={e => change(e.target.value)}
          />
        </label>
        {canGenerate && (
          <button type="button" className="secondary" onClick={generate}>
            <Dices /> Сгенерировать
          </button>
        )}
      </div>
      {!canGenerate && <small>Для генерации укажите базовый домен на вкладке «Настройки».</small>}
      {current && current !== value && (
        <small className="rn-previous">Прежний домен {current}. Его DNS-запись сохранится.</small>
      )}
      {manualDNS && value && <small>До проверки создайте A-запись для этого адреса на IP ноды.</small>}
    </>
  )
}
