import { type FormEvent, useState } from 'react'
import { ArrowRight, Copy, Check, Server } from 'lucide-react'
import { type Machine, type Group, type Enrollment } from '../../entities/fleet/model'
import { Dialog, CopyValue } from '../../shared/ui'
import { TcpSettings } from '../tcp/TcpSettings'

export type Modal =
  | { kind: 'tcp'; node: Machine; nodes?: Machine[] }
  | { kind: 'new' | 'edit' | 'delete'; node?: Machine }
  | { kind: 'group' | 'removeGroup'; group?: Group }
  | { kind: 'token'; enrollment: Enrollment }

export function Editor({
  modal,
  groups,
  close,
  save,
  error,
  busy,
}: {
  modal: Modal
  groups: Group[]
  close: () => void
  save: (url: string, data: object) => void
  error: string
  busy: boolean
}) {
  const n = 'node' in modal ? modal.node : undefined
  const [copied, markCopied] = useState(false)
  const [copyError, markError] = useState(false)
  const g = 'group' in modal ? modal.group : undefined
  const kind = modal.kind
  const group = kind === 'group' || kind === 'removeGroup'
  const deleting = kind === 'delete' || kind === 'removeGroup'
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    const id = group ? g?.id : n?.id
    save(
      '/api/' +
        (group ? 'groups' : 'nodes') +
        (id ? '/' + id + (deleting ? '/delete' : '/edit') : ''),
      deleting || group ? data : { ...data, ip: String(data.ip).trim() || null },
    )
  }
  if (modal.kind === 'tcp')
    return (
      <TcpSettings
        node={modal.node}
        nodes={modal.nodes}
        close={close}
        save={save}
        busy={busy}
        error={error}
      />
    )
  if (modal.kind === 'token') {
    const en = modal.enrollment
    const installed = en.rotation || en.reconnect
    return (
      <Dialog close={close}>
        <h2 id="modal-heading">
          {en.reconnect ? 'Переподключение агента' : en.rotation ? 'Замена ключа' : 'Подключение сервера'}
        </h2>
        <p className="enroll-target">
          <Server size={20} />
          {en.name || en.endpoint}
        </p>
        {en.command ? (
          <>
            <p>
              {en.reconnect
                ? 'Выполните команду по SSH на том же сервере. Агент получит новый ключ и перезапустится. Дождитесь свежего сигнала и проверьте настройки TCP.'
                : en.rotation
                ? 'Выполните команду по SSH на привязанном сервере. Agent перезапустится с новым ключом. После подтверждения исчезнет кнопка отмены замены.'
                : 'Вставьте команду в Bash по SSH на этом сервере. Она установит Docker при необходимости, запустит Agent и Helper и привяжет сервер к панели.'}
            </p>
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(en.command!)
                  markCopied(true)
                  markError(false)
                } catch {
                  markError(true)
                }
              }}
            >
              {copied ? <Check /> : <Copy />}
              {copied ? 'Команда скопирована' : 'Скопировать команду'}
            </button>
            {copyError && (
              <p role="alert">
                Браузер запретил копирование. Разрешите доступ к буферу обмена или используйте
                скрытый ввод ниже.
              </p>
            )}
            <p>
              В команде одноразовый токен до {new Date(en.token_expires).toLocaleTimeString('ru')}.
              Не пересылайте её. Если терминал записывается, выберите скрытый ввод.
            </p>
            <details className="enroll-manual">
              <summary>{en.reconnect ? 'Переподключение' : en.rotation ? 'Замена' : 'Установка'} со скрытым вводом токена</summary>
              <p>Выполните команду и вставьте токен по запросу.</p>
              <CopyValue value={en.manual_command!} />
              <CopyValue value={en.token} secret />
            </details>
          </>
        ) : (
          <>
            <p>
              На панели ещё нет установочного комплекта. В каталоге доверенного комплекта Agent
              выполните команду и введите токен до{' '}
              {new Date(en.token_expires).toLocaleTimeString('ru')}.
            </p>
            <CopyValue value={'sudo bash install.sh ' + en.endpoint + (installed ? ' --rotate' : '')} />
            <CopyValue value={en.token} secret />
          </>
        )}
        <button className={en.command ? 'enroll-open' : 'primary'} onClick={close}>
          {installed ? 'Готово' : 'К серверу'}
          <ArrowRight />
        </button>
      </Dialog>
    )
  }
  return (
    <Dialog close={close}>
      <h2 id="modal-heading">
        {group
          ? deleting
            ? 'Удалить группу?'
            : g
              ? 'Изменить группу'
              : 'Новая группа'
          : deleting
            ? 'Удалить сервер?'
            : n
              ? 'Изменить сервер'
              : 'Новый сервер'}
      </h2>
      <form onSubmit={submit}>
        {deleting ? (
          <p>
            {group
              ? 'Группа «' + g?.name + '» будет удалена. Серверы останутся в проекте без группы.'
              : '«' +
                n?.name +
                '» исчезнет из проекта. Ключ и токен будут отозваны. Agent и Helper останутся на хосте, измерения сохранятся в базе.'}
          </p>
        ) : (
          <label>
            Название
            <input
              name="name"
              required
              maxLength={group ? 100 : 80}
              defaultValue={n?.name || g?.name}
              placeholder={group ? 'Например, Европа' : 'Например, Berlin-01'}
            />
          </label>
        )}
        {!deleting && !group && (
          <>
            <label>
              IP-адрес
              <input
                name="ip"
                defaultValue={n?.ip || ''}
                placeholder="IPv4 или IPv6"
                maxLength={45}
              />
            </label>
            <div className="pair">
              <label>
                Группа
                <input
                  list="group-list"
                  name="group_name"
                  maxLength={100}
                  defaultValue={n?.group_name}
                  placeholder="Выбрать или создать"
                />
              </label>
              <datalist id="group-list">
                {groups.map((g) => (
                  <option key={g.id} value={g.name} />
                ))}
              </datalist>
              <label>
                Страна
                <input name="country" maxLength={100} defaultValue={n?.country} />
              </label>
            </div>
            <label>
              Провайдер
              <input name="provider" maxLength={100} defaultValue={n?.provider} />
            </label>
            <small>Проверку портов можно настроить в карточке сервера через «Настроить TCP».</small>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className={'primary ' + (deleting ? 'destructive' : '')} disabled={busy}>
          {deleting
            ? 'Удалить'
            : g || n
              ? 'Сохранить'
              : group
                ? 'Создать группу'
                : 'Создать сервер'}
          {!deleting && <ArrowRight />}
        </button>
      </form>
    </Dialog>
  )
}
