import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { AgentStatus, Kind, Role, TeamMessage, TeamSnapshot } from '../types'
import {
  BOARD_FILE,
  BRAND,
  buildBoard,
  clientTextProblem,
  DEAL_MODE,
  DELIVERABLES,
  deliverableFrom,
  deliverablesOf,
  doneCount,
  isAllDone,
  isApproval,
  israelTime,
  KIND_NAME,
  kindOfId,
  kindsOf,
  markDone,
  minusOneDay,
  netOf,
  netPattern,
  newDealId,
  normalizeRole,
  noticesOnApprove,
  noticesOnDone,
  QUOTE_MODE,
  readBoard,
  roleBrief,
  roleFromIntro,
  roleFromWord,
  roleInfo,
  ROLES,
  withoutNet,
} from './team'
import type { DealInput } from './team'

// NAOR ROYAL TOURS – the team.
// Three agent chats run this mod: deals, content, quotes. They share one folder:
// deal-board.md (the deal for the network), quote-board.md (a quote for one
// client) and .naor-team/ (who is online, and an inbox per agent).
// The person approves in the deals chat ("אישור"): a deal goes to the content
// agent; after "זה הצעה ללקוח", the approved quote goes to the quotes agent.

const PANE = 'naor-team'
const TITLE = 'NAOR ROYAL TOURS – הצוות'
const POLL_MS = 2000
const HEARTBEAT_MS = 15000
const ONLINE_MS = 45000
const APPROVAL_WINDOW_MS = 3 * 60 * 60 * 1000
const KINDS: Kind[] = ['deal', 'quote']

const C = {
  white: '#FFFFFF',
  cream: '#F6EFE3',
  creamDeep: '#EADFCB',
  caramel: '#B8834F',
  caramelDeep: '#8A5A2E',
  black: '#17130F',
  ink: '#3A322A',
  muted: '#8E8173',
  green: '#2F7D4F',
  amber: '#C08A1E',
}

const EMPTY_TEAM: TeamSnapshot = {
  boards: { deal: '', quote: '' },
  agents: {},
  queued: {},
  log: [],
  quoteMode: false,
  readAt: 0,
  dir: '',
}
const roleAtom = atom({ plugin: 'naor-agents-team', key: 'role' } as const, null as Role | null, { shape: 'role-2' })
const teamAtom = atom({ plugin: 'naor-agents-team', key: 'team' } as const, EMPTY_TEAM, { shape: 'team-2' })

type Dollar = EngineInterface

// Module state: starts over on a reload; what must outlast it is in files or $.store.
let root = ''
let sessionId = ''
let liveStatus: AgentStatus['status'] = 'idle'
let approvedAt = 0
let approvedKind: Kind = 'deal'
let lastBeat = 0
let lastSnapshot = ''
let busyPoll = false
const boardTexts: Record<Kind, string> = { deal: '', quote: '' }

const paths = () => ({
  board: (k: Kind) => `${root}/${BOARD_FILE[k]}`,
  team: `${root}/.naor-team`,
  agent: (r: Role) => `${root}/.naor-team/agents/${r}.json`,
  inbox: (r: Role) => `${root}/.naor-team/inbox/${r}.json`,
  log: `${root}/.naor-team/log.json`,
  mode: `${root}/.naor-team/quote-mode.json`,
  out: (dealId: string) => `${root}/deliverables/${dealId}`,
})

// ---------- files, read and changed under a version ----------

async function readText($: Dollar, path: string): Promise<{ text: string; version: number }> {
  if (!(await $.fs.exists(path))) return { text: '', version: 0 }
  const { version = 0 } = await $.fs.stat(path)
  const text = await $.fs.read(path)
  return { text: typeof text === 'string' ? text : '', version }
}

async function change($: Dollar, path: string, fn: (text: string) => string | null): Promise<string | null> {
  for (let i = 0; i < 12; i++) {
    const { text, version } = await readText($, path)
    const next = fn(text)
    if (next === null || next === text) return text
    const { isSet } = await $.fs.write(path, next, { ifVersion: version })
    if (isSet) return next
    await $.clock.sleep(40 + i * 30)
  }
  throw new Error(`לא הצלחתי לשמור את ${path}: קובץ עסוק`)
}

function parseJson<T>(text: string, fallback: T): T {
  try {
    return text ? (JSON.parse(text) as T) : fallback
  } catch {
    return fallback
  }
}

async function changeJson<T>($: Dollar, path: string, fallback: T, fn: (v: T) => T | null) {
  await change($, path, text => {
    const next = fn(parseJson(text, fallback))
    return next === null ? null : JSON.stringify(next, null, 2)
  })
}

// ---------- the quote mode of the deals chat ----------

async function readQuoteMode($: Dollar): Promise<boolean> {
  return parseJson<{ on?: boolean }>((await readText($, paths().mode)).text, {}).on === true
}

async function setQuoteMode($: Dollar, on: boolean) {
  await $.fs.write(paths().mode, JSON.stringify({ on, at: Date.now() }, null, 2))
  await update($, teamAtom, prev => ({ ...prev, quoteMode: on }))
  const role = await read($, roleAtom)
  if (role) showStatus($, role, on)
}

function showStatus($: Dollar, role: Role, quoteMode: boolean) {
  const info = roleInfo(role)
  const mode = role === 'deals' ? (quoteMode ? ' · מצב: הצעה ללקוח' : ' · מצב: דיל לרשת') : ''
  $.ui.status(`${info.icon} ${info.name}${mode} · ${BRAND}`)
}

// ---------- messages between the chats ----------

async function send($: Dollar, from: Role | 'system', to: Role, kind: TeamMessage['kind'], text: string, dealId?: string) {
  const msg: TeamMessage = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    from,
    to,
    kind,
    text,
    at: Date.now(),
    dealId,
  }
  await changeJson<TeamMessage[]>($, paths().inbox(to), [], list => [...list, msg].slice(-50))
  await changeJson<TeamMessage[]>($, paths().log, [], list => [...list, msg].slice(-40))
}

async function logOnly($: Dollar, from: Role, text: string, dealId?: string) {
  const msg: TeamMessage = { id: `${Date.now().toString(36)}-log`, from, to: from, kind: 'info', text, at: Date.now(), dealId }
  await changeJson<TeamMessage[]>($, paths().log, [], list => [...list, msg].slice(-40))
}

/** Takes this agent's undelivered messages, marking them delivered. */
async function takeInbox($: Dollar, role: Role): Promise<TeamMessage[]> {
  let taken: TeamMessage[] = []
  await changeJson<TeamMessage[]>($, paths().inbox(role), [], list => {
    taken = list.filter(m => !m.deliveredAt)
    if (taken.length === 0) return null
    const now = Date.now()
    return list.map(m => (m.deliveredAt ? m : { ...m, deliveredAt: now }))
  })
  // A message for a deal or quote that has since been replaced is dropped.
  return taken.filter(m => {
    if (!m.dealId) return true
    const current = readBoard(boardTexts[kindOfId(m.dealId)], kindOfId(m.dealId)).dealId
    return !current || current === m.dealId
  })
}

const fromName = (m: TeamMessage) => (m.from === 'system' ? 'המערכת' : roleInfo(m.from).name)
const asStart = (m: TeamMessage) => `[הודעה אוטומטית מ${fromName(m)}]\n${m.text}`
const asInfo = (m: TeamMessage) => `עדכון מ${fromName(m)} (לידיעה, אין צורך לענות): ${m.text}`

/** Between turns: a start message opens a turn of its own, an update waits for the next. */
async function deliverInbox($: Dollar, role: Role) {
  for (const m of await takeInbox($, role)) {
    if (m.kind === 'start') {
      $.ui.toast(`${roleInfo(role).icon} ${fromName(m)}: ${m.text.split('\n')[0]}`)
      await $.prompt.submit({ text: asStart(m) })
    } else {
      $.ui.toast(`${fromName(m)}: ${m.text}`)
      await $.session.append({ message: { type: 'user', content: [{ type: 'text', text: asInfo(m) }] } })
    }
  }
}

// ---------- this chat's place in the team ----------

async function beat($: Dollar, role: Role | null) {
  if (!role || !root) return
  lastBeat = Date.now()
  const me: AgentStatus = { role, sessionId, status: liveStatus, updatedAt: lastBeat }
  await $.fs.write(paths().agent(role), JSON.stringify(me, null, 2))
}

async function setRole($: Dollar, role: Role, isQuiet = false) {
  await update($, roleAtom, () => role)
  if (sessionId) await $.store.set(`role:${sessionId}`, role)
  showStatus($, role, (await read($, teamAtom)).quoteMode)
  await beat($, role)
  if (!isQuiet) await poll($)
}

async function poll($: Dollar) {
  if (busyPoll || !root) return
  busyPoll = true
  try {
    const p = paths()
    for (const k of KINDS) boardTexts[k] = (await readText($, p.board(k))).text
    const agents: TeamSnapshot['agents'] = {}
    const queued: TeamSnapshot['queued'] = {}
    for (const { role } of ROLES) {
      const a = await readText($, p.agent(role))
      if (a.text) agents[role] = parseJson<AgentStatus | undefined>(a.text, undefined)
      const inbox = parseJson<TeamMessage[]>((await readText($, p.inbox(role))).text, [])
      queued[role] = inbox.filter(m => !m.deliveredAt).length
    }
    const log = parseJson<TeamMessage[]>((await readText($, p.log)).text, [])
      .filter(m => normalizeRole(m.to) && (m.from === 'system' || normalizeRole(m.from)))
      .slice(-8)
    const quoteMode = await readQuoteMode($)
    const snap: TeamSnapshot = {
      boards: { ...boardTexts },
      agents,
      queued,
      log,
      quoteMode,
      readAt: Date.now(),
      dir: root,
    }
    const key = JSON.stringify({ ...snap, readAt: 0 })
    if (key !== lastSnapshot) {
      lastSnapshot = key
      await update($, teamAtom, () => snap)
    }
    const role = await read($, roleAtom)
    if (role) {
      await deliverInbox($, role)
      if (Date.now() - lastBeat > HEARTBEAT_MS) await beat($, role)
    }
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err)
    await update($, teamAtom, prev => ({ ...prev, error }))
  } finally {
    busyPoll = false
  }
}

async function findRoot($: Dollar): Promise<string> {
  const here = (await $.session.root()).replace(/\/+$/, '')
  try {
    const { exitCode, stdout } = await $.process.run(
      ['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'],
      { cwd: here, timeoutMs: 5000 },
    )
    const dir = stdout.trim()
    // In a worktree the common dir is the main checkout's .git: the team
    // shares the main checkout, whatever worktree a chat runs in.
    if (exitCode === 0 && dir.endsWith('/.git')) return dir.slice(0, -5)
  } catch {
    // not a git folder: the session's own folder
  }
  return here
}

export const register: Register = on => {
  // ---------- events ----------

  on('session.start', async ($, e, next) => {
    const result = await next(e)
    root = await findRoot($)
    sessionId = await $.session.id()

    const remembered = normalizeRole(await read($, roleAtom)) ?? normalizeRole(await $.store.get(`role:${sessionId}`))
    if (remembered) await setRole($, remembered)
    else $.ui.status(`👥 ${BRAND} · כתבו /agent ותפקיד (דילים | תוכן | הצעות)`)

    await $.tool.register({
      name: 'team_approve_deal',
      title: 'העברת דיל או הצעה מאושרים לצוות',
      isDeferred: false,
      description:
        `סוכן הדילים של ${BRAND} בלבד, ורק אחרי שהמשתמש כתב "אישור". ` +
        'דיל לרשת: נשמר ב-deal-board.md ועובר לסוכן התוכן. ' +
        'אחרי שהמשתמש אמר "זה הצעה ללקוח": נשמר ב-quote-board.md ועובר לסוכן ההצעות. הכלי יודע לבד איזה מהשניים. ' +
        'free_cancellation_real_date הוא התאריך האמיתי: הכלי כותב בעצמו יום אחד לפניו.',
      inputSchema: {
        type: 'object',
        required: ['destination', 'client_price'],
        properties: {
          destination: { type: 'string', description: 'היעד, למשל "לרנקה, קפריסין"' },
          dates: { type: 'string', description: 'התאריכים ומספר הלילות' },
          hotel: { type: 'string', description: 'שם המלון ומיקומו' },
          stars: { type: 'string', description: 'דירוג כוכבים, למשל 4' },
          airline: { type: 'string', description: 'חברת התעופה (אותה חברה הלוך וחזור)' },
          outbound: { type: 'string', description: 'טיסת הלוך: יום, תאריך ושעות' },
          inbound: { type: 'string', description: 'טיסת חזור: יום, תאריך ושעות' },
          client_price: { type: 'string', description: 'המחיר ללקוח (נטו + עמלה)' },
          net_price: { type: 'string', description: 'מחיר הנטו: פנימי בלבד' },
          free_cancellation_real_date: { type: 'string', description: 'תאריך הביטול החינם האמיתי, למשל 16.12.2026' },
          client_name: { type: 'string', description: 'הצעה ללקוח בלבד: שם הלקוח' },
          travelers: { type: 'string', description: 'הצעה ללקוח בלבד: מספר הנוסעים והרכב (מבוגרים, ילדים)' },
          notes: { type: 'string', description: 'הערות לסוכן הבא (בקשות הלקוח, סוג חדר, ארוחות)' },
        },
      },
    })
    await $.tool.register({
      name: 'team_mark_done',
      title: 'סימון תוצר כמוכן',
      isDeferred: false,
      description:
        `מסמן תוצר כמוכן ומעדכן לבד את סוכן הדילים של ${BRAND}. ` +
        'סוכן התוכן: whatsapp | instagram | tiktok (ב-text הטקסט המלא) | reel (ב-file נתיב הקובץ). ' +
        'סוכן ההצעות: pdf (ב-file נתיב קובץ ההצעה). טקסט עם מחיר הנטו, או עם שם המותג שלא כתוב NAOR ROYAL TOURS, נדחה.',
      inputSchema: {
        type: 'object',
        required: ['deliverable'],
        properties: {
          deliverable: { type: 'string', enum: DELIVERABLES.map(d => d.key) },
          text: { type: 'string', description: 'הטקסט המלא של התוצר, כפי שיוצא ללקוחות' },
          file: { type: 'string', description: 'נתיב הקובץ (ריל או הצעת מחיר)' },
        },
      },
    })
    await $.tool.register({
      name: 'team_status',
      title: 'העבודה הפעילה והצוות',
      isDeferred: false,
      isReadOnly: true,
      description:
        `מחזיר את הדיל הפעיל ו/או ההצעה ללקוח של ${BRAND}, מה מוכן ומה לא, והיכן שמורים התוצרים. ` +
        'קראו לו במקום לבקש מהמשתמש להעתיק פרטים משיחה אחרת.',
      inputSchema: { type: 'object', properties: {} },
    })

    await $.command.register({
      name: 'agent',
      description: 'קובע את התפקיד של השיחה הזו בצוות: דילים, תוכן או הצעות',
      argumentHint: 'דילים | תוכן | הצעות',
    })
    await $.command.register({ name: 'team', description: 'פותח את הפאנל "הצוות – מי עובד על מה"' })

    await poll($)
    $.clock.every(POLL_MS, () => void poll($))
    void $.ui.open({ id: PANE, title: TITLE })

    return result
  })

  on('session.state', async ($, e, next) => {
    liveStatus = e.status
    const role = await read($, roleAtom)
    if (role) {
      await beat($, role)
      if (e.status === 'idle') await poll($)
    }
    return next(e)
  })

  on('command.run', { command: 'agent' }, async ($, e) => {
    const word = e.args.trim()
    const list = ROLES.map(r => r.short).join(' | ')
    if (!word) {
      const role = await read($, roleAtom)
      return {
        text: role
          ? `השיחה הזו היא ${roleInfo(role).name}. להחלפה: /agent ${list}`
          : `לשיחה הזו עוד אין תפקיד. כתבו למשל: /agent תוכן (${list})`,
      }
    }
    const role = roleFromWord(word)
    if (!role) return { text: `לא הכרתי את התפקיד "${word}". אפשר: ${list}` }
    const other = (await read($, teamAtom)).agents[role]
    await setRole($, role)
    const clash =
      other && other.sessionId !== sessionId && Date.now() - other.updatedAt < ONLINE_MS
        ? '\nשימו לב: שיחה אחרת הייתה עד עכשיו בתפקיד הזה. מעכשיו ההודעות לתפקיד מגיעות לכאן.'
        : ''
    return { text: `${roleInfo(role).icon} מעכשיו השיחה הזו היא ${roleInfo(role).name} של ${BRAND}.${clash}` }
  })

  on('command.run', { command: 'team' }, async $ => {
    const { isPlaced } = await $.ui.open({ id: PANE, title: TITLE })
    return { text: isPlaced ? 'הפאנל "הצוות" פתוח ליד השיחה.' : 'המסך הזה לא מציג פאנלים צדדיים.' }
  })

  on('prompt.submit', async ($, e, next) => {
    // The person's own words: typed, from the phone, or from the desktop app's host.
    const isPerson = e.origin === undefined || ['composer', 'bridge', 'sdk'].includes(e.origin.kind)
    let role = await read($, roleAtom)
    const context: string[] = []

    if (isPerson) {
      const intro = roleFromIntro(e.text)
      if (intro && intro !== role) {
        await setRole($, intro, true)
        role = intro
      }
      // What waits for this agent rides along with the person's own prompt.
      if (role) {
        for (const m of await takeInbox($, role)) context.push(m.kind === 'start' ? asStart(m) : asInfo(m))
      }
      if (role === 'deals') {
        let quoteMode = await readQuoteMode($)
        if (DEAL_MODE.test(e.text) && quoteMode) {
          await setQuoteMode($, false)
          quoteMode = false
          context.push('המשתמש אמר שזה דיל לרשת, לא הצעה ללקוח. כשיאשר, הדיל יעבור לסוכן התוכן.')
        } else if (QUOTE_MODE.test(e.text) && !quoteMode) {
          await setQuoteMode($, true)
          quoteMode = true
          context.push(
            'המשתמש אמר שזה הצעה ללקוח. הכן הצעה ללקוח (שאל על שם הלקוח ומספר הנוסעים אם חסר) והצג לו אותה. ' +
              'אל תעביר כלום עד שיכתוב "אישור". באישור, team_approve_deal יעביר לסוכן ההצעות (לא לסוכן התוכן).',
          )
        }
        if (isApproval(e.text)) {
          approvedAt = Date.now()
          approvedKind = quoteMode ? 'quote' : 'deal'
          context.push(
            approvedKind === 'quote'
              ? 'המשתמש אישר עכשיו את ההצעה ללקוח. קרא מיד ל-team_approve_deal עם כל פרטי ההצעה מהשיחה הזו ' +
                  '(שם הלקוח, נוסעים, הדיל, מחיר נטו ותאריך הביטול החינם האמיתי). היא תעבור לסוכן ההצעות.'
              : 'המשתמש אישר עכשיו את הדיל. קרא מיד ל-team_approve_deal עם כל פרטי הדיל המאושר מהשיחה הזו ' +
                  '(כולל מחיר נטו ותאריך הביטול החינם האמיתי). הדיל יעבור לסוכן התוכן.',
          )
        } else {
          context.push(`מצב נוכחי בשיחה הזו: ${quoteMode ? 'הצעה ללקוח (האישור הבא עובר לסוכן ההצעות)' : 'דיל לרשת (האישור הבא עובר לסוכן התוכן)'}.`)
        }
      }
    }
    if (role) context.unshift(roleBrief(role))
    if (context.length === 0) return next(e)

    return next({ ...e, context: [...(e.context ?? []), ...context] })
  })

  // ---------- the tools ----------

  on('tool.run', { tool: 'mcp__naor-agents-team__team_status' }, async $ => {
    await poll($)
    const role = await read($, roleAtom)
    const team = await read($, teamAtom)
    const kinds = role ? kindsOf(role) : KINDS
    const parts: string[] = []
    for (const k of kinds) {
      const text = team.boards[k]
      const board = readBoard(text, k)
      if (!board.dealId) {
        parts.push(`## ${KIND_NAME[k]}\n${BOARD_FILE[k]} ריק: אין עדיין ${k === 'quote' ? 'הצעה ללקוח מאושרת' : 'דיל מאושר'}.`)
        continue
      }
      const out = paths().out(board.dealId)
      const files = (await $.fs.exists(out)) ? (await $.fs.list(out)).map(f => `${out}/${f.name}`) : []
      parts.push(
        (role === 'deals' ? text : withoutNet(text)) + (files.length ? `\n\n### תוצרים שמורים\n${files.join('\n')}` : ''),
      )
    }
    const agents = ROLES.map(r => {
      const a = team.agents[r.role]
      const online = a && Date.now() - a.updatedAt < ONLINE_MS
      return `${r.name}: ${online ? (a!.status === 'busy' ? 'עובד' : a!.status === 'waiting' ? 'ממתין למשתמש' : 'פנוי') : 'לא מחובר'}`
    })
    const text =
      parts.join('\n\n') +
      `\n\n## הצוות\n${agents.join('\n')}` +
      (role === 'deals' ? `\n\nמצב שיחת הדילים: ${team.quoteMode ? 'הצעה ללקוח' : 'דיל לרשת'}` : '') +
      (role && role !== 'deals' ? '\n\n(מחיר הנטו הוסתר: הוא לא מגיע ללקוחות.)' : '')
    return { result: text }
  })

  on('tool.run', { tool: 'mcp__naor-agents-team__team_approve_deal' }, async ($, e) => {
    const role = await read($, roleAtom)
    if (role !== 'deals') return { deny: 'רק סוכן הדילים מעביר דילים והצעות. בשיחה של סוכן הדילים כתבו /agent דילים.' }
    if (!approvedAt || Date.now() - approvedAt > APPROVAL_WINDOW_MS) {
      return { deny: 'המשתמש עוד לא כתב "אישור" בשיחה הזו. מחכים לאישור שלו לפני ששומרים ומעבירים.' }
    }
    const input = e as unknown as DealInput
    if (!input.destination || !input.client_price) return { deny: 'חסרים יעד ומחיר ללקוח.' }

    const kind = approvedKind
    const dealId = newDealId(Date.now(), kind)
    const status = kind === 'quote' ? 'מאושר · סוכן ההצעות בעבודה' : 'מאושר · סוכן התוכן בעבודה'
    const text = buildBoard(input, dealId, status, kind)
    await change($, paths().board(kind), () => text)
    boardTexts[kind] = text
    approvedAt = 0
    if (kind === 'quote') await setQuoteMode($, false)

    const dealLine = [kind === 'quote' ? input.client_name : '', input.destination, input.dates].filter(Boolean).join(' · ')
    for (const n of noticesOnApprove(kind, dealLine)) await send($, 'deals', n.to, n.kind, n.text, dealId)
    await poll($)

    const cancel = input.free_cancellation_real_date ? minusOneDay(input.free_cancellation_real_date) : undefined
    return {
      result:
        (kind === 'quote'
          ? `ההצעה ללקוח נשמרה ב-quote-board.md (מזהה ${dealId}) ועברה לסוכן ההצעות. השיחה חזרה למצב דיל לרשת.`
          : `הדיל נשמר ב-deal-board.md (מזהה ${dealId}) ועבר לסוכן התוכן.`) +
        (cancel
          ? cancel.isShifted
            ? ` ביטול חינם נכתב ${cancel.text} (יום לפני התאריך האמיתי).`
            : ` לא זיהיתי את תאריך הביטול, אז הוא נכתב כפי שנשלח: ${cancel.text}. כדאי לבדוק.`
          : ' לא נשלח תאריך ביטול חינם.'),
    }
  })

  on('tool.run', { tool: 'mcp__naor-agents-team__team_mark_done' }, async ($, e) => {
    const role = await read($, roleAtom)
    if (!role) return { deny: 'לשיחה הזו אין תפקיד בצוות. כתבו /agent ותפקיד.' }
    const input = e as unknown as { deliverable?: string; text?: string; file?: string }
    const d = deliverableFrom(input.deliverable ?? '')
    if (!d) return { deny: 'לא זיהיתי את התוצר. אפשר: whatsapp, instagram, tiktok, reel, pdf.' }
    if (d.owner !== role) {
      return { deny: `${d.name} שייך ל${roleInfo(d.owner).name}, לא ל${roleInfo(role).name}.` }
    }
    await poll($)
    const board = readBoard(boardTexts[d.kind], d.kind)
    if (!board.dealId) {
      return {
        deny:
          d.kind === 'quote'
            ? 'אין הצעה ללקוח מאושרת ב-quote-board.md. מחכים שסוכן הדילים יעביר הצעה אחרי אישור.'
            : 'אין דיל מאושר ב-deal-board.md. מחכים שסוכן הדילים יעביר דיל אחרי אישור.',
      }
    }

    let where = ''
    if (input.text && input.text.trim()) {
      const problem = clientTextProblem(input.text, netOf(board))
      if (problem) return { deny: `${problem} תקנו ושלחו שוב.` }
      where = `${paths().out(board.dealId)}/${d.key}.md`
      await $.fs.write(where, input.text.trim() + '\n')
    }
    if (input.file && input.file.trim()) {
      const f = input.file.trim()
      const abs = /^(?:\/|[A-Za-z]:[\\/])/.test(f) ? f : `${(await $.session.cwd()).replace(/\/+$/, '')}/${f}`
      if (!(await $.fs.exists(abs))) return { deny: `הקובץ ${abs} לא נמצא.` }
      where = where ? `${where} · ${abs}` : abs
    }
    if (!where) {
      return { deny: d.isText ? 'שלחו ב-text את הטקסט המלא של התוצר.' : 'שלחו ב-file את נתיב הקובץ.' }
    }

    const total = deliverablesOf(d.kind).length
    const next = await change($, paths().board(d.kind), text =>
      markDone(text, d.key, n => (n === total ? '🎉 הכל מוכן' : `בעבודה · ${n}/${total} תוצרים מוכנים`)),
    )
    boardTexts[d.kind] = next ?? boardTexts[d.kind]
    const after = readBoard(boardTexts[d.kind], d.kind)
    const allDone = isAllDone(after)
    const dealLine = [after.fields['לקוח'], after.fields['יעד'], after.fields['תאריכים']].filter(Boolean).join(' · ')
    const notices = noticesOnDone(d.key, dealLine, where, allDone)
    for (const n of notices) await send($, role, n.to, n.kind, n.text, board.dealId)
    if (notices.length === 0) await logOnly($, role, `✅ ${d.name} מוכן`, board.dealId)
    await poll($)

    const told = [...new Set(notices.map(n => roleInfo(n.to).name))]
    return {
      result:
        `${d.name} סומן כמוכן ב-${BOARD_FILE[d.kind]} (נשמר ב: ${where}).` +
        (told.length ? ` עדכנתי את: ${told.join(', ')}.` : '') +
        (allDone ? ' 🎉 הכל מוכן.' : ''),
    }
  })

  // No file this team writes may carry a net price, but the boards.
  on('tool.call', async ($, e, next) => {
    if (e.tool !== 'Write' && e.tool !== 'Edit') return next(e)
    const nets = KINDS.map(k => netPattern(netOf(readBoard(boardTexts[k], k)))).filter((x): x is RegExp => x !== null)
    if (nets.length === 0) return next(e)
    const input = e as unknown as { file_path?: string; content?: string; new_string?: string; edits?: { new_string?: string }[] }
    const path = (input.file_path ?? '').replace(/\\/g, '/')
    if (/(?:deal|quote)-board\.md$|\/\.naor-team\//.test(path)) return next(e)
    const text = [input.content, input.new_string, ...(input.edits ?? []).map(x => x.new_string)].filter(Boolean).join('\n')
    if (nets.some(n => n.test(text))) {
      return {
        deny: `הקובץ ${path} כולל מחיר נטו. מחיר הנטו נשאר רק ב-deal-board.md / quote-board.md ולעולם לא מגיע ללקוח: השתמשו במחיר ללקוח.`,
      }
    }
    return next(e)
  })

  // ---------- the pane ----------

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const team = await read($, teamAtom)
    const me = await read($, roleAtom)
    const deal = readBoard(team.boards.deal, 'deal')
    const quote = readBoard(team.boards.quote, 'quote')
    const now = Date.now()

    const T = (
      children: string,
      color: string = C.ink,
      size?: 'caption' | 'footnote' | 'body' | 'heading' | 'title',
      weight?: 'regular' | 'medium' | 'semibold' | 'bold',
    ) => (
      <Text dir="rtl" color={color} size={size} weight={weight}>
        {children}
      </Text>
    )

    const stateOf = (role: Role) => {
      const a = team.agents[role]
      const status = role === me ? liveStatus : a?.status
      const online = role === me || (a !== undefined && now - a.updatedAt < ONLINE_MS)
      if (!online) return { dot: '⚫', label: 'לא מחובר', color: C.muted, status: undefined }
      if (status === 'busy') return { dot: '🟢', label: 'עובד עכשיו', color: C.green, status }
      if (status === 'waiting') return { dot: '🟡', label: 'ממתין לך', color: C.amber, status }
      return { dot: '⚪', label: 'פנוי', color: C.ink, status }
    }

    const taskOf = (role: Role, status?: string) => {
      if (role === 'deals') {
        return team.quoteMode
          ? 'מכין הצעה ללקוח · באישור שלך היא עוברת לסוכן ההצעות'
          : 'מחפש דיל לרשת · באישור שלך הוא עובר לסוכן התוכן'
      }
      const board = role === 'content' ? deal : quote
      if (!board.dealId) return role === 'content' ? 'מחכה לדיל מאושר' : 'מחכה להצעה ללקוח (רק כשצריך)'
      const open = deliverablesOf(board.kind).filter(d => !board.done[d.key])
      if (open.length === 0) return 'סיים את החלק שלו ✓'
      return `${status === 'busy' ? 'עובד על' : 'נשאר'}: ${open.map(d => d.name).join(', ')}`
    }

    if (e.props.placement === 'widget') {
      const busy = ROLES.filter(r => stateOf(r.role).status === 'busy').map(r => r.icon).join(' ')
      return (
        <Box flexDirection="column" alignItems="flex-end" padding={1} backgroundColor={C.black}>
          {T(deal.fields['יעד'] ?? 'אין דיל מאושר', C.cream, 'footnote', 'semibold')}
          {T(`תוכן ${doneCount(deal)}/${deliverablesOf('deal').length}`, C.caramel, 'body', 'bold')}
          {T(busy ? `עובדים: ${busy}` : 'אף אחד לא עובד כרגע', C.creamDeep, 'caption')}
        </Box>
      )
    }

    const header = (
      <Box flexDirection="column" alignItems="center" paddingY={1} paddingX={2} backgroundColor={C.black}>
        <Text color={C.caramel} size="heading" weight="bold">
          NAOR ROYAL TOURS
        </Text>
        <Text color={C.creamDeep} size="caption">
          ━━━━━━  ✦  ━━━━━━
        </Text>
        {T('הצוות · מי עובד על מה', C.cream, 'footnote', 'medium')}
      </Box>
    )

    const meRow = (
      <Box flexDirection="row-reverse" justifyContent="space-between" paddingX={1}>
        {T('השיחה הזו:', C.muted, 'footnote')}
        {me
          ? T(`${roleInfo(me).icon} ${roleInfo(me).name}`, C.caramelDeep, 'footnote', 'semibold')
          : T('בלי תפקיד · כתבו /agent דילים | תוכן | הצעות', C.amber, 'footnote', 'semibold')}
      </Box>
    )

    const workCard = (kind: Kind) => {
      const board = kind === 'deal' ? deal : quote
      const total = deliverablesOf(kind).length
      const done = doneCount(board)
      const title = kind === 'deal' ? 'הדיל לרשת' : 'הצעה ללקוח'
      const empty =
        kind === 'deal'
          ? 'אין עדיין דיל מאושר. בשיחה של סוכן הדילים כתבו "אישור".'
          : 'אין הצעה פעילה. בשיחת הדילים כתבו "זה הצעה ללקוח", ואחר כך "אישור".'
      return (
        <Box
          key={`work-${kind}`}
          flexDirection="column"
          alignItems="flex-end"
          paddingX={2}
          paddingY={1}
          backgroundColor={C.white}
          borderStyle="round"
          borderColor={C.caramel}
        >
          {T(title, C.caramelDeep, 'caption', 'semibold')}
          {board.dealId ? (
            <Box flexDirection="column" alignItems="flex-end">
              {T(
                [kind === 'quote' ? board.fields['לקוח'] : '', board.fields['יעד']].filter(Boolean).join(' · ') || '—',
                C.black,
                'heading',
                'bold',
              )}
              {T(
                [board.fields['תאריכים'], board.fields['מחיר ללקוח']].filter(Boolean).join(' · ') || '—',
                C.ink,
                'footnote',
              )}
              {T(
                `${done}/${total} מוכנים · ${board.dealId}`,
                done === total ? C.green : C.caramelDeep,
                'caption',
                'semibold',
              )}
            </Box>
          ) : (
            T(empty, C.muted, 'footnote')
          )}
        </Box>
      )
    }

    const cards = ROLES.map(r => {
      const s = stateOf(r.role)
      const board = r.role === 'content' ? deal : r.role === 'quotes' ? quote : undefined
      const mine = board ? deliverablesOf(board.kind) : []
      const queued = team.queued[r.role] ?? 0
      return (
        <Box
          key={`agent-${r.role}`}
          flexDirection="column"
          gap={0}
          paddingX={2}
          paddingY={1}
          backgroundColor={C.white}
          borderStyle="round"
          borderColor={r.role === me ? C.caramel : C.creamDeep}
        >
          <Box flexDirection="row-reverse" justifyContent="space-between">
            {T(`${r.icon}  ${r.name}${r.role === me ? ' (כאן)' : ''}`, C.black, 'body', 'semibold')}
            {T(`${s.dot} ${s.label}`, s.color, 'caption', 'semibold')}
          </Box>
          {T(taskOf(r.role, s.status), C.ink, 'footnote')}
          {board?.dealId && mine.length > 0 && (
            <Box flexDirection="row-reverse" flexWrap="wrap" columnGap={2}>
              {mine.map(d => T(`${board.done[d.key] ? '✅' : '🕓'} ${d.name}`, board.done[d.key] ? C.green : C.muted, 'caption'))}
            </Box>
          )}
          {queued > 0 && T(`📨 ${queued} הודעות ממתינות${s.status ? '' : ' · יגיעו כשהשיחה תיפתח'}`, C.caramelDeep, 'caption', 'semibold')}
        </Box>
      )
    })

    const activity = (
      <Box flexDirection="column" alignItems="stretch" paddingX={2} paddingY={1} backgroundColor={C.creamDeep} borderStyle="round" borderColor={C.creamDeep}>
        {T('פעילות אחרונה', C.caramelDeep, 'caption', 'semibold')}
        {team.log.length === 0
          ? T('עוד אין העברות בין הסוכנים.', C.muted, 'caption')
          : [...team.log]
              .reverse()
              .slice(0, 6)
              .map(m => {
                const fromRole = m.from === 'system' ? null : normalizeRole(m.from)
                const toRole = normalizeRole(m.to)
                const from = fromRole ? roleInfo(fromRole).short : 'מערכת'
                const to = toRole ? roleInfo(toRole).short : ''
                const first = (m.text.split('\n')[0] ?? '').slice(0, 90)
                return T(`${israelTime(m.at)} · ${from}${fromRole !== toRole && to ? ` ← ${to}` : ''}: ${first}`, C.ink, 'caption')
              })}
      </Box>
    )

    return (
      <Box flexDirection="column" gap={1} padding={1} backgroundColor={C.cream}>
        {header}
        {meRow}
        {workCard('deal')}
        {(quote.dealId || team.quoteMode) && workCard('quote')}
        {cards}
        {activity}
        <Box flexDirection="column" alignItems="center">
          {T(
            team.error ? `שגיאה: ${team.error}` : team.readAt ? `מתעדכן לבד · ${israelTime(team.readAt, true)}` : 'טוען…',
            team.error ? '#A33A2B' : C.muted,
            'caption',
          )}
        </Box>
      </Box>
    )
  })
}
