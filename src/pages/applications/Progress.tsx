import { CheckCircle2, CircleAlert, LoaderCircle, ChevronDown } from 'lucide-react'
import { dnsChallenge, type Job } from './model'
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
  linking: 'Подключаем сертификат к Docker и Nginx',
  starting: 'Запускаем контейнер Remnawave Node',
  verifying: 'Ожидаем ответа на порту API',
  rollback: 'Восстанавливаем сетевые настройки',
  succeeded: 'Remnawave Node установлена',
  ready: 'Сервер готов к установке',
  failed: 'Задание остановлено',
}
const errors: Record<string, string> = {
  blocklist_check:
    'Не удалось прочитать старый список. Проверьте наличие nft и доступ к systemd на ноде.',
  blocklist_backup: 'Не удалось сохранить копию. Проверьте свободное место на сервере.',
  blocklist_remove:
    'Не удалось полностью удалить старый список. Проверьте результат отката и повторите проверку.',
  tuning: 'Ядро отклонило параметры профиля. Проверьте поддержку выбранных групп.',
  checking: 'Не удалось прочитать конфигурацию хоста. Проверьте Docker, SSH и файлы ноды.',
  missing_profile: 'Проверьте запущенный контейнер remnanode, NODE_PORT и настройки менеджера.',
  conflict: 'Проверьте файлы настроек и каталог журналов. Ссылки не поддерживаются.',
  ipv6: 'Обнаружены адреса, маршрут или соединения IPv6. Выберите «Сохранить».',
  clock: 'Проверьте доступность службы синхронизации времени.',
  docker: 'Не удалось применить настройки службы Docker.',
  logs: 'Не удалось настроить logrotate.',
  host_rules: 'Не удалось применить правила UFW. Проверьте доступ и порядок правил.',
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
  site: 'Установка сайта прервана. Подробная причина не передана. Проверьте журнал Certbot на ноде.',
  site_packages:
    'Не удалось установить Nginx или Certbot. Проверьте репозитории APT и наличие плагина python3-certbot-dns-cloudflare для DNS-01.',
  public_ip: 'Не удалось определить публичный IPv4 ноды. Проверьте исходящие HTTPS-соединения.',
  cf_access:
    'Cloudflare отклонил запрос. Проверьте токен, доступ к зоне домена и права Zone Read и DNS Edit.',
  cf_record:
    'Не удалось настроить A-запись. Проверьте зону и существующие A или CNAME. Чужие записи не перезаписываются.',
  dns_mismatch:
    'Домен не указывает на IPv4 ноды. Проверьте A-запись в режиме DNS only и ответы 1.1.1.1 и 8.8.8.8.',
  dns_ipv6: 'AAAA не соответствует IPv6 ноды. Исправьте запись или включите IPv6 на сервере.',
  site_files:
    'Не удалось загрузить или проверить сайт. Проверьте доступ ноды к GitHub и свободное место.',
  nginx:
    'Не удалось применить конфигурацию Nginx. Проверьте nginx -t, порт 80 и конфликты server_name.',
  http_timeout:
    'Let’s Encrypt не смог подключиться к домену по TCP/80. Проверьте входящие соединения или выберите DNS-01.',
  http_challenge:
    'Не пройдена проверка HTTP-01. Проверьте доступ к /.well-known/acme-challenge/ по порту 80 или выберите DNS-01.',
  dns_challenge:
    'Let’s Encrypt не подтвердил TXT-запись _acme-challenge. Проверьте делегирование DNS и распространение TXT.',
  cf_plugin:
    'Certbot не смог выполнить проверку через Cloudflare. Проверьте плагин, зону и право DNS Edit у токена.',
  acme_limit:
    'Let’s Encrypt временно ограничил выпуск. Срок следующей попытки указан в журнале Certbot.',
  acme_contact: 'Let’s Encrypt отклонил контактный адрес. Исправьте email в настройках сайта.',
  certificate:
    'Не удалось получить сертификат. Проверьте /var/log/letsencrypt/letsencrypt.log на ноде.',
  cert_mount:
    'Не удалось подключить сертификат к ноде. Проверьте файлы сертификата и тома Docker Compose.',
  renewal: 'Не удалось настроить продление. Проверьте remnanode-cert-renew.timer и состояние systemd.',
  retry_conflict:
    'Файлы изменились или принадлежат другой установке. Автоматический повтор остановлен. Проверьте /opt/remnanode и /etc/remnanode.',
  retry_busy:
    'На сервере уже есть контейнер remnanode. Повтор остановлен, чтобы сохранить работающую установку.',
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
  const { host, website, access, blocklist } = job.settings
  const cleanupStages: Record<string, string> = {
    checking: 'Ищем старый список блокировок IP',
    ready: progress.completed?.includes('blocklist_empty')
      ? 'Старый список блокировок не найден'
      : 'Найдены компоненты старого списка блокировок',
    backup: 'Сохраняем резервную копию списка и файлов',
    blocklist_remove: 'Отключаем обновление списка и удаляем его правила',
    blocklist_table: 'Найдена таблица inet remnanode_blocklist',
    blocklist_units: 'Найдено обновление списка через systemd',
    blocklist_files: 'Найдены служебные файлы или кэш',
    blocklist_empty: 'Компонентов старого списка нет',
    rollback: 'Восстанавливаем старый список из копии',
    succeeded: 'Старый список блокировок IP удалён',
  }
  const editing = job.operation === 'host_check' || job.operation === 'host_apply'
  const dns = website
    ? website.cloudflare && website.acme !== 'http-01'
    : !!job.settings.settings?.acme && dnsChallenge(job.settings.settings)
  const hostStages: Record<string, string> = {
    ready: 'Хост проверен',
    succeeded: website
      ? 'Настройки сайта применены'
      : access
        ? 'Доступ к API настроен'
        : 'Настройки хоста применены',
    site: website?.site ? 'Настраиваем сайт и сертификат' : 'Отключаем сайт',
    backup: 'Сохраняем исходные параметры хоста',
    tuning: 'Применяем профиль ядра',
    clock: 'Включаем синхронизацию времени',
    logs: 'Настраиваем ротацию журналов',
    docker: 'Проверяем Docker',
    host_rules: 'Применяем правила UFW',
    firewall: 'Проверяем связь с панелью',
    rollback: 'Восстанавливаем настройки хоста',
  }
  const label = (step: string) => {
    if (blocklist && cleanupStages[step]) return cleanupStages[step]
    if (editing && hostStages[step]) return hostStages[step]
    if (step === 'certificate')
      return 'Получаем сертификат Let’s Encrypt · ' + (dns ? 'DNS-01' : 'HTTP-01')
    if (step === 'dns') return 'Проверяем A и AAAA домена'
    return stages[step] || step
  }
  const steps =
    job.operation === 'host_apply' && blocklist
      ? ['checking', 'backup', 'blocklist_remove', 'firewall']
      : job.operation === 'host_apply' && website
        ? [
            'checking',
            'backup',
            'firewall',
            'site',
            ...(website.site ? ['dns', 'website', 'certificate', 'linking'] : []),
          ]
        : job.operation === 'host_apply' && access
          ? [
              'checking',
              'backup',
              'configuration',
              'host_rules',
              ...(access.api_port ? ['verifying'] : []),
              'firewall',
            ]
          : job.operation === 'host_apply' && host
            ? [
                'checking',
                'backup',
                'tuning',
                ...['clock', 'logs', 'docker', 'ufw']
                  .filter(g => host.groups.includes(g))
                  .map(g => (g === 'ufw' ? 'host_rules' : g)),
                'firewall',
              ]
            : job.operation === 'check' || job.operation === 'host_check'
              ? ['checking']
              : [
                  'checking',
                  'dependencies',
                  'download',
                  'backup',
                  'configuration',
                  'firewall',
                  ...(job.settings.settings?.site
                    ? [
                        'site',
                        'dns',
                        'website',
                        'certificate',
                        ...(job.settings.settings.acme ? ['linking'] : []),
                      ]
                    : []),
                  'starting',
                  'verifying',
                ]
  const complete = progress.completed || []
  const failed =
    reason && (complete.length || job.operation === 'check' || editing)
      ? steps.find(step => !complete.includes(step))
      : undefined
  const heading =
    failed === 'certificate'
      ? 'Не удалось получить сертификат · ' + (dns ? 'DNS-01' : 'HTTP-01')
      : failed
        ? 'Сбой на этапе «' + label(failed) + '»'
        : label(stage)
  const Icon = !finished_at ? LoaderCircle : reason ? CircleAlert : CheckCircle2
  const value =
    finished_at && !reason
      ? 100
      : Math.min(96, Math.round(((complete.length + 0.35) * 100) / steps.length))
  return (
    <section className={'rn-progress ' + (reason ? 'issue' : '')} aria-live="polite">
      <div>
        <Icon className={!finished_at ? 'rn-spin' : ''} />
        <strong>{heading}</strong>
        {!finished_at && <small>{progress.elapsed || 0} с</small>}
      </div>
      {!finished_at && (
        <div
          className="rn-track"
          role="progressbar"
          aria-label="Завершённые этапы"
          aria-valuenow={steps.filter(step => complete.includes(step)).length}
          aria-valuemax={steps.length}
        >
          <i style={{ width: value + '%' }} />
        </div>
      )}
      {reason && <p role="alert">{errors[reason] || 'Проверьте состояние сервера.'}</p>}
      {complete.includes('rollback') && <p>Настройки восстановлены.</p>}
      <details>
        <summary>
          Подробнее <ChevronDown />
        </summary>
        {[...new Set([...steps, ...complete])].map(step => (
          <small key={step}>
            {complete.includes(step) ? '✓' : step === failed ? '✕' : step === stage ? '●' : '○'}　
            {label(step)}
          </small>
        ))}
        <small>
          {new Date(job.created_at).toLocaleString('ru')} · {job.initiator}
        </small>
        {finished_at && (
          <small>
            {new Date(finished_at).toLocaleString('ru')} · {label(stage)}
          </small>
        )}
      </details>
    </section>
  )
}
