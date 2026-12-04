export type Role = 'deals' | 'content' | 'video' | 'sales'

export type AgentStatus = {
  role: Role
  sessionId: string
  status: 'busy' | 'waiting' | 'idle'
  updatedAt: number
}

export type TeamMessage = {
  id: string
  from: Role | 'system'
  to: Role
  kind: 'start' | 'info'
  dealId?: string
  text: string
  at: number
  deliveredAt?: number
}

export type TeamSnapshot = {
  board: string
  agents: Partial<Record<Role, AgentStatus>>
  queued: Partial<Record<Role, number>>
  log: TeamMessage[]
  readAt: number
  dir: string
  error?: string
}

declare module 'claude-code' {
  interface PluginState {
    'naor-team': {
      role: Shaped<Role | null>
      team: Shaped<TeamSnapshot>
    }
  }
}
