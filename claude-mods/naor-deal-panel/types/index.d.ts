export type BoardFile = {
  /** The file's text, as read; empty while it has not been read. */
  text: string
  /** Absolute path of deal-board.md. */
  path: string
  /** Last modification of the file, ms since the epoch; 0 while unread. */
  mtimeMs: number
  /** When the panel last read the file, ms since the epoch. */
  readAt: number
  /** Set when the file could not be read or created. */
  error?: string
}

declare module 'claude-code' {
  interface PluginState {
    'naor-deal-panel': { board: Shaped<BoardFile> }
  }
}
