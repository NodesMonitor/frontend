import { useState } from 'react'
import { KeyRound, Trash2 } from 'lucide-react'
import type { Machine, Enrollment } from '../../entities/fleet/model'
import { api } from '../../shared/api/client'
import { Dialog, CopyValue } from '../../shared/ui'
import { Editor } from '../management/Editor'

type Action = 'rotate' | 'reconnect' | 'cancel-rotation' | 'uninstall' | 'revoke'

export function Credentials({ node, refresh }: { node: Machine; refresh: () => void }) {
  const [dialog, show] = useState<Action>()
  const [busy, working] = useState(false)
  const [error, fail] = useState('')
  const [command, setCommand] = useState('')
  const [enrollment, setEnrollment] = useState<Enrollment>()

  function close() {
    if (busy) return
    show(undefined)
    setCommand('')
    setEnrollment(undefined)
    fail('')
  }

  async function run(action: Action) {
    working(true)
    fail('')
    try {
      const result = await api<Enrollment>('/api/nodes/' + node.id + '/' + action, {})
      if (action === 'rotate' || action === 'reconnect') setEnrollment(result)
      else if (action === 'uninstall') setCommand(result.command!)
      else {
        setCommand('')
        show(undefined)
      }
      refresh()
    } catch (e) {
      fail((e as Error).message)
    } finally {
      working(false)
    }
  }

  if (enrollment) return (
    <Editor modal={{ kind: 'token', enrollment }} close={close} groups={[]}
      error="" busy={false} save={() => {}} />
  )

  return (
    <div className="node-updates">
      <div className="update-actions">
        {node.enrolled_at ? (
          <>
            <button className="secondary" onClick={() => show('rotate')}>
              <KeyRound size={17} />Заменить ключ
            </button>
            {node.token_active && (
              <button onClick={() => show('cancel-rotation')}>Отменить замену</button>
            )}
            <button onClick={() => show('revoke')}>Отозвать доступ</button>
          </>
        ) : (
          <button className="secondary" onClick={() => show('reconnect')}>
            <KeyRound size={17} />Переподключить
          </button>
        )}
        <button onClick={() => show('uninstall')}><Trash2 size={17} />Удалить с хоста</button>
      </div>
      {dialog && (
        <Dialog close={close}>
          <h2 id="modal-heading">{node.name}</h2>
          {dialog === 'uninstall' ? (
            <>
              <p>Команда для Bash по SSH остановит Agent и Helper, удалит их файлы, очередь и локальные резервные копии. Docker и другие приложения сохранятся.</p>
              {command ? (
                <>
                  <CopyValue value={command} />
                  <p>Дождитесь успешного удаления на сервере. Затем отзовите ключ. Запись сервера останется в проекте.</p>
                  <button disabled={busy} className="primary" onClick={() => show('revoke')}>
                    Перейти к отзыву доступа
                  </button>
                </>
              ) : (
                <button disabled={busy} className="primary" onClick={() => run(dialog)}>
                  Получить команду удаления
                </button>
              )}
            </>
          ) : (
            <>
              <p>{dialog === 'reconnect'
                ? 'Агент остался на сервере после отзыва доступа? Создайте команду для него. История сохранится. Новый токен действует 15 минут и заменит предыдущий. Если агент удалён, откройте карточку сервера и выпустите токен установки.'
                : dialog === 'rotate'
                ? 'Создать одноразовый токен на 15 минут? Предыдущий токен перестанет работать. Действующий ключ сохранится до первого подключения с новым ключом.'
                : dialog === 'revoke'
                  ? 'Отключить агента? Ключи и токены будут отозваны, TCP-цели сброшены, незавершённые обновления отменены. Для подключения потребуется регистрация.'
                  : 'Аннулировать новый токен и неподтверждённый ключ? Действующий ключ сохранится.'}</p>
              <button className="primary" disabled={busy} onClick={() => run(dialog)}>
                {dialog === 'rotate' || dialog === 'reconnect' ? 'Создать команду' : dialog === 'revoke' ? 'Подтвердить отзыв' : 'Подтвердить отмену'}
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
    </div>
  )
}
