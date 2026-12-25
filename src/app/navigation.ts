import {
  Bot,
  Boxes,
  CircleHelp,
  Bell,
  Activity,
  CircleAlert,
  CircleUserRound,
  Folder,
  LayoutDashboard,
  Server,
  Settings,
} from 'lucide-react'

export const pages = {
  overview: ['Обзор', LayoutDashboard],
  servers: ['Серверы', Server],
  incidents: ['Инциденты', CircleAlert],
  availability: ['Доступность', Activity],
  notifications: ['Уведомления', Bell],
  groups: ['Группы', Folder],
  agents: ['Агенты', Bot],
  applications: ['Приложения', Boxes],
  help: ['Справка', CircleHelp],
  settings: ['Настройки', Settings],
  profile: ['Профиль', CircleUserRound],
} as const
export type Page = keyof typeof pages
export const all = Object.keys(pages) as Page[]
export const primary: Page[] = all.filter((p) => p !== 'settings' && p !== 'profile')
export function route() {
  const [name, id] = (location.hash.slice(1) || localStorage.getItem('landing') || 'overview').split('/')
  return { page: all.includes(name as Page) ? (name as Page) : 'overview', id: id || '' }
}
