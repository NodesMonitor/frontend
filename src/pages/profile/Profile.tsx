import { LogOut } from 'lucide-react'
import type { User } from '../../entities/fleet/model'

export function Profile({ user, signout }: { user: User; signout: () => void }) {
  return (
    <section className="surface preferences">
      <h2>Учётная запись</h2>
      <div>
        Логин<b>{user.login}</b>
      </div>
      <div>
        Проект<b>{user.project}</b>
      </div>
      <button className="secondary" onClick={signout}>
        <LogOut />
        Выйти
      </button>
    </section>
  )
}
