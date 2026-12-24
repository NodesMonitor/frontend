import { useState, type FormEvent } from 'react'
import { LogOut } from 'lucide-react'
import type { User } from '../../entities/fleet/model'
import { api } from '../../shared/api/client'
import { useSeries } from '../../shared/hooks/useSeries'
import './profile.css'

type Session = { id: string; created_at: string; expires_at: string; current: boolean }

export function Profile({ user, signout }: { user: User; signout: () => void }) {
  const { data, retry, failed } = useSeries<Session[]>('/api/sessions')
  const [busy, setBusy] = useState(false)
  const [message, report] = useState('')
  const [issue, fail] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    report('')
    if (values.get('password') !== values.get('repeat')) {
      fail('Пароли не совпадают')
      return
    }
    await change('/api/password', {
      current: values.get('current'),
      password: values.get('password'),
    }, 'Пароль изменён. Остальные сеансы завершены.', form)
  }

  async function change(url: string, body: object, text: string, form?: HTMLFormElement) {
    setBusy(true)
    fail('')
    report('')
    try {
      await api(url, body)
      form?.reset()
      report(text)
      retry()
    } catch (err) {
      fail((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="account-grid">
      <section className="surface preferences">
        <h2>Учётная запись</h2>
        <div>Логин<b>{user.login}</b></div>
        <div>Проект<b>{user.project}</b></div>
        <button className="secondary" onClick={signout}><LogOut />Выйти</button>
      </section>
      <section className="surface preferences">
        <h2>Смена пароля</h2>
        <form onSubmit={submit}>
          <label>Текущий пароль<input required type="password" autoComplete="current-password" name="current" maxLength={256} /></label>
          <label>Новый пароль<input required type="password" autoComplete="new-password" name="password" minLength={12} maxLength={256} /></label>
          <label>Повторите пароль<input required type="password" autoComplete="new-password" name="repeat" minLength={12} maxLength={256} /></label>
          <small>От 12 до 256 символов. На других устройствах потребуется войти заново.</small>
          <button className="primary" disabled={busy}>Изменить пароль</button>
        </form>
      </section>
      {message && <p role="status">{message}</p>}
      {issue && <p role="alert">{issue}</p>}
      <section className="surface preferences">
        <h2>Активные сеансы</h2>
        {failed && <button onClick={retry}>Не удалось загрузить. Повторить</button>}
        {!data && !failed && <p>Загружаем сеансы…</p>}
        {data?.map(s => (
          <div key={s.id}>
            <span>{s.current ? 'Этот сеанс' : 'Другой сеанс'} · {s.id.slice(0, 6)}
              <br /><small>Вход {new Date(s.created_at).toLocaleString('ru')}</small>
              <br /><small>До {new Date(s.expires_at).toLocaleString('ru')}</small>
            </span>
            {!s.current && <button className="secondary" disabled={busy}
              onClick={() => change('/api/sessions/' + s.id + '/close', {}, 'Сеанс завершён')}>
              Завершить
            </button>}
          </div>
        ))}
      </section>
    </div>
  )
}
