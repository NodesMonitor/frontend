import { Cpu, HardDrive, MemoryStick } from 'lucide-react'

export const metrics = {
  cpu: ['CPU', Cpu],
  ram: ['RAM', MemoryStick],
  disk: ['Диски', HardDrive],
} as const
export type Metric = keyof typeof metrics
export type Rule = { enabled: boolean; threshold: number; hold_minutes: number }
export type Channel = { enabled: boolean; chat_id: string; message_thread_id: number | null }
export const base = '/api/notifications'
