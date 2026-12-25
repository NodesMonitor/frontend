import { CheckCircle2, CircleAlert, LoaderCircle, ChevronDown } from 'lucide-react'
import type { Job } from './model'
const stages: Record<string, string> = {
  queued: 'Ожидаем подключения агента',
  delivered: 'Ожидаем ответа Helper',
  checking: 'Проверяем сервер и доступ по SSH',
  dependencies: 'Проверяем UFW и зависимости Python',
  download: 'Загружаем образ remnawave/node',
  backup: 'Сохраняем правила UFW и настройки ядра',
  configuration: 'Применяем правила доступа',
  firewall: 'Проверяем связь с панелью после изменения UFW',
  site: 'Устанавливаем Nginx и Certbot',
  dns: 'Ожидаем подтверждения DNS домена',
  website: 'Загружаем файлы сайта и настраиваем Nginx',
  certificate: 'Получаем сертификат Let’s Encrypt',
  starting: 'Запускаем контейнер Remnawave Node',
  verifying: 'Ожидаем ответа на порту API',
  rollback: 'Восстанавливаем сетевые настройки',
  succeeded: 'Remnawave Node установлена',
  ready: 'Сервер готов к установке',
  failed: 'Задание остановлено',
}
const errors: Record<string, string> = {
  unsupported: 'Нужны Debian или Ubuntu, Docker Compose, systemd и Python 3.',
  occupied: 'Один из выбранных портов занят. Проверьте раздел «Порты».',
  installed: 'Найдена существующая установка или файлы Remnawave. Они сохранены.',
  firewall:
    'Проверьте UFW. При сторонних службах или правилах нужен активный UFW с запретом входящих и поддержкой IPv6.',
  ssh: 'Не удалось подтвердить действующий порт SSH.',
  changed: 'Настройки хоста изменились. Повторите проверку.',
  storage: 'Проверьте свободное место на диске.',
  download: 'Не удалось скачать образ из Docker Hub.',
  dependencies: 'Не удалось установить зависимости. Проверьте доступ к репозиториям APT.',
  site: 'Проверьте DNS, доступность HTTP и состояние Nginx. Перед повтором проверьте файлы сайта на сервере.',
  configuration: 'Не удалось применить настройки.',
  starting: 'Контейнер не запустился.',
  verifying: 'API не ответил. Проверьте SECRET_KEY и порт.',
  timeout: 'Время ожидания истекло.',
  revoked: 'Доступ агента отозван.',
  interrupted: 'Работа прервана.',
  rollback_failed:
    'Не удалось полностью выполнить откат. Проверьте UFW и контейнер через консоль сервера.',
  busy: 'Сервер занят.',
  invalid: 'Проверьте параметры установки и версию Helper.',
}
export function Progress({ job }: { job: Job }) {
  const { stage, progress, reason, finished_at } = job
  const steps =
    job.operation === 'check'
      ? ['checking']
      : [
          'checking',
          'dependencies',
          'download',
          'backup',
          'configuration',
          'firewall',
          ...(job.settings.settings.site ? ['site', 'dns', 'website', 'certificate'] : []),
          'starting',
          'verifying',
        ]
  const complete = progress.completed || []
  const Icon = !finished_at ? LoaderCircle : reason ? CircleAlert : CheckCircle2
  const value =
    finished_at && !reason
      ? 100
      : Math.min(96, Math.round(((complete.length + 0.35) * 100) / steps.length))
  return (
    <section className={'rn-progress ' + (reason ? 'issue' : '')} aria-live="polite">
      <div>
        <Icon className={!finished_at ? 'rn-spin' : ''} />
        <strong>{stages[stage]}</strong>
        {!finished_at && <small>{progress.elapsed || 0} с</small>}
      </div>
      {!finished_at && (
        <div
          className="rn-track"
          role="progressbar"
          aria-label="Завершённые этапы"
          aria-valuenow={complete.length}
          aria-valuemax={steps.length}
        >
          <i style={{ width: value + '%' }} />
        </div>
      )}
      {complete.includes('rollback') && <p>Сетевые настройки восстановлены.</p>}
      {reason && <p>{errors[reason] || 'Проверьте состояние сервера.'}</p>}
      <details>
        <summary>
          Подробнее <ChevronDown />
        </summary>
        {[...new Set([...steps, ...complete])].map((step) => (
          <small key={step}>
            {complete.includes(step) ? '✓' : step === stage ? '●' : '○'}　{stages[step]}
          </small>
        ))}
        <small>
          {new Date(job.created_at).toLocaleString('ru')} · {job.initiator}
        </small>
        {finished_at && (
          <small>
            {new Date(finished_at).toLocaleString('ru')} · {stages[stage]}
          </small>
        )}
      </details>
    </section>
  )
}
