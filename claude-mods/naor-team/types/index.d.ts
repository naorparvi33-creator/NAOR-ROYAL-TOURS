export type Role = 'deals' | 'content' | 'quotes'

/** A deal for the network, or a quote for one client. */
export type Kind = 'deal' | 'quote'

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
  boards: Record<Kind, string>
  agents: Partial<Record<Role, AgentStatus>>
  queued: Partial<Record<Role, number>>
  log: TeamMessage[]
  /** The deals chat's next approval goes to the quotes agent. */
  quoteMode: boolean
  readAt: number
  dir: string
  error?: string
}

declare module 'claude-code' {
  interface PluginState {
    'naor-agents-team': {
      role: Shaped<Role | null>
      team: Shaped<TeamSnapshot>
    }
  }
}
