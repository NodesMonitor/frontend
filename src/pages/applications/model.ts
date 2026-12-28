export type Settings = {
  panel_ip: string
  api_port: number
  tcp: number[]
  udp: number[]
  http: boolean
  ipv6: boolean
  restrict_userns: boolean
  site: boolean
  transport: 'reality' | 'tls'
  email: string
  cloudflare: boolean
  acme?: 'auto' | 'dns-01' | 'http-01'
}
export type Plan = { settings: Settings; domain: string; retry_of?: string | null }
export type HostProfile = {
  groups: string[]
  ipv6: 'keep' | 'enable' | 'disable'
  ipv6_ports: boolean
  tcp: number[]
  udp: number[]
}
export type Website = Pick<Settings, 'site' | 'transport' | 'email' | 'cloudflare' | 'acme'> & {domain: string}
export type Access = { panel_ip: string | null; api_port: number | null }
export type Job = {
  node_id: string
  id: string
  operation: 'install' | 'check' | 'host_check' | 'host_apply'
  stage: string
  reason: string
  settings: Partial<Plan> & { host?: HostProfile; website?: Website; access?: Access; blocklist?: true }
  finished_at: string | null
  created_at: string
  initiator: string
  progress: { ssh_ports?: number[]; firewall?: string; elapsed?: number; completed?: string[] }
}
export type State = {
  settings: Settings
  base_domain?: string
  has_token: boolean
  enabled: boolean
  jobs: Job[]
  devices: {
    node_id: string
    installed: boolean
    seen_at: string
    package_id: string
    retry_id?: string | null
    website?: Website | null
  }[]
}

export function dnsChallenge(s: Pick<Settings, 'acme' | 'cloudflare'>) {
  return s.acme === 'dns-01' || (s.acme !== 'http-01' && s.cloudflare)
}

export const draft = (s: Settings) => ({
  ...s,
  cloudflare: s.site && !s.acme ? true : s.cloudflare,
  acme: s.acme ?? 'auto',
  api_port: String(s.api_port),
  tcp: s.tcp.join(', '),
  udp: s.udp.join(', ') || '443',
  allowUDP: !!s.udp.length,
})
export type Draft = ReturnType<typeof draft>

export function prepare(d: Draft, domain: string, defaults: boolean): Plan {
  const { allowUDP, ...s } = d
  const ports = (value: string) => value.split(',').map((p) => (/^\d+$/.test(p.trim()) ? Number(p) : 0))
  const settings = {
    ...s,
    panel_ip: s.panel_ip.trim(),
    api_port: Number(s.api_port),
    tcp: ports(s.tcp),
    udp: allowUDP ? ports(s.udp) : [],
    email: s.email.trim(),
  }
  if (s.acme === 'dns-01' && !s.cloudflare) throw Error('Для DNS-01 нужен Cloudflare.')
  const ip = settings.panel_ip.split('.')
  if (
    ip.length !== 4 ||
    ip.some((p) => !/^(0|[1-9]\d{0,2})$/.test(p) || Number(p) > 255) ||
    ['0', '127'].includes(ip[0]) ||
    +ip[0] >= 224
  )
    throw Error('Укажите IPv4 панели Remnawave в разделе «Настройки».')
  if (
    s.site &&
    (!/^[^@\s]+@[^@\s]+\.[a-z]+$/i.test(settings.email) || !settings.tcp.includes(443) || !s.http)
  )
    throw Error('Для сайта нужны email, HTTP и клиентский TCP/443.')
  const name = s.site && !defaults ? domain.trim().toLowerCase() : ''
  if (s.site && !defaults && !validDomain(name))
    throw Error('Введите домен сайта без https://.')
  const tcp = [
    settings.api_port,
    ...settings.tcp,
    ...(s.http ? [80] : []),
    ...(s.site ? [s.transport === 'tls' ? 8080 : 8443] : []),
  ]
  for (const list of [tcp, settings.udp]) {
    if (list.some((n) => !Number.isInteger(n) || n < 1 || n > 65535))
      throw Error('Укажите порты от 1 до 65535 через запятую.')
    if (new Set(list).size !== list.length)
      throw Error('Проверьте совпадение портов одного протокола, включая API и локальный порт сайта.')
  }
  return { settings, domain: name }
}

export function validDomain(name: string) {
  return name.length <= 253 && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(name)
}

const words = [
  'amber', 'birch', 'cedar', 'delta', 'elm', 'fern', 'grove', 'hazel',
  'iris', 'jade', 'kite', 'lunar', 'maple', 'north', 'ocean', 'pine',
  'quartz', 'river', 'stone', 'tide', 'umber', 'violet', 'willow', 'zenith',
  'alpine', 'brook', 'coral', 'dawn', 'frost', 'lake', 'mist', 'plum',
]

export function normalizedBase(input: string) {
  const name = input.trim().toLowerCase().replace(/\.$/, '')
  return name.length <= 237 && validDomain(name) ? name : ''
}

export function baseDomain(input: string) {
  const name = normalizedBase(input)
  if (input.trim() && !name)
    throw Error('Укажите базовый домен без https://, пути и звёздочки, например example.org.')
  return name
}

// The node's random UUID keeps the initial preview stable across sessions.
// Only an explicit request for another name uses a fresh UUID.
export function suggestDomain(base: string, uuid: string) {
  const name = normalizedBase(base)
  if (!name) return ''
  const seed = parseInt(uuid.slice(-12), 16)
  const word = words[seed % words.length]
  const number = Math.floor(seed / words.length) % 1_000_000_000
  return word + String(number).padStart(9, '0') + '.' + name
}
