import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { AgentStatus, Role, TeamMessage, TeamSnapshot } from '../types'
import {
  APPROVE,
  BRAND,
  buildBoard,
  clientTextProblem,
  DELIVERABLES,
  deliverableFrom,
  israelTime,
  markDone,
  minusOneDay,
  netOf,
  newDealId,
  netPattern,
  noticesOnApprove,
  noticesOnDone,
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
// Every agent chat runs this mod. The chats share one folder: deal-board.md
// (the deal and its deliverables) and .naor-team/ (who is online, and an inbox
// per agent). A chat that finishes something writes the next agent's inbox;
// that agent's chat picks it up within two seconds and starts on its own.

const PANE = 'naor-team'
const TITLE = 'NAOR ROYAL TOURS – הצוות'
const POLL_MS = 2000
const HEARTBEAT_MS = 15000
const ONLINE_MS = 45000
const APPROVAL_WINDOW_MS = 3 * 60 * 60 * 1000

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

const EMPTY_TEAM: TeamSnapshot = { board: '', agents: {}, queued: {}, log: [], readAt: 0, dir: '' }
const roleAtom = atom({ plugin: 'naor-team', key: 'role' } as const, null as Role | null, { shape: 'role-1' })
const teamAtom = atom({ plugin: 'naor-team', key: 'team' } as const, EMPTY_TEAM, { shape: 'team-1' })


type Dollar = EngineInterface

// Module state: starts over on a reload; what must outlast it is in $.state.
let root = ''
let sessionId = ''
let liveStatus: AgentStatus['status'] = 'idle'
let approvedAt = 0
let lastBeat = 0
let lastSnapshot = ''
let busyPoll = false
let boardText = ''

const paths = () => ({
  board: `${root}/deal-board.md`,
  team: `${root}/.naor-team`,
  agent: (r: Role) => `${root}/.naor-team/agents/${r}.json`,
  inbox: (r: Role) => `${root}/.naor-team/inbox/${r}.json`,
  log: `${root}/.naor-team/log.json`,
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

async function logOnly($: Dollar, from: Role | 'system', text: string, dealId?: string) {
  const msg: TeamMessage = { id: `${Date.now().toString(36)}-log`, from, to: 'deals', kind: 'info', text, at: Date.now(), dealId }
  await changeJson<TeamMessage[]>($, paths().log, [], list => [...list, { ...msg, to: from === 'system' ? 'deals' : from }].slice(-40))
}

/** Takes this agent's undelivered messages, marking them delivered. */
async function takeInbox($: Dollar, role: Role): Promise<TeamMessage[]> {
  const dealId = readBoard(boardText).dealId
  let taken: TeamMessage[] = []
  await changeJson<TeamMessage[]>($, paths().inbox(role), [], list => {
    taken = list.filter(m => !m.deliveredAt)
    if (taken.length === 0) return null
    const now = Date.now()
    return list.map(m => (m.deliveredAt ? m : { ...m, deliveredAt: now }))
  })
  // A message for a deal that has since been replaced is dropped.
  return taken.filter(m => !(m.dealId && dealId && m.dealId !== dealId))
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
  const info = roleInfo(role)
  $.ui.status(`${info.icon} ${info.name} · ${BRAND}`)
  await beat($, role)
  if (!isQuiet) await poll($)
}

async function poll($: Dollar) {
  if (busyPoll || !root) return
  busyPoll = true
  try {
    const p = paths()
    const board = await readText($, p.board)
    boardText = board.text
    const agents: TeamSnapshot['agents'] = {}
    const queued: TeamSnapshot['queued'] = {}
    for (const { role } of ROLES) {
      const a = await readText($, p.agent(role))
      if (a.text) agents[role] = parseJson<AgentStatus | undefined>(a.text, undefined)
      const inbox = parseJson<TeamMessage[]>((await readText($, p.inbox(role))).text, [])
      queued[role] = inbox.filter(m => !m.deliveredAt).length
    }
    const log = parseJson<TeamMessage[]>((await readText($, p.log)).text, []).slice(-8)
    const snap: TeamSnapshot = { board: board.text, agents, queued, log, readAt: Date.now(), dir: root }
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

    const remembered = (await read($, roleAtom)) ?? ((await $.store.get(`role:${sessionId}`)) as Role | undefined) ?? null
    if (remembered) await setRole($, remembered)
    else $.ui.status(`👥 ${BRAND} · כתבו /agent ותפקיד`)

    await $.tool.register({
      name: 'team_approve_deal',
      title: 'אישור דיל לצוות',
      isDeferred: false,
      description:
        `סוכן הדילים של ${BRAND} בלבד, ורק אחרי שהמשתמש כתב "מאשר את הדיל": שומר את הדיל המאושר ב-deal-board.md ` +
        'ושולח לסוכן התוכן ולסוכן הסרטונים "יש דיל חדש, תתחילו". ' +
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
        },
      },
    })
    await $.tool.register({
      name: 'team_mark_done',
      title: 'סימון תוצר כמוכן',
      isDeferred: false,
      description:
        `מסמן תוצר של הדיל הפעיל כמוכן ב-deal-board.md ומעדכן לבד את הסוכן הבא בתור של ${BRAND}. ` +
        'deliverable: whatsapp | instagram | tiktok | reel | pdf. ' +
        'לתוצרי טקסט (whatsapp, instagram, tiktok) שלחו ב-text את הטקסט המלא שיוצא ללקוחות; ' +
        'לריל ול-PDF שלחו ב-file את נתיב הקובץ. טקסט עם מחיר הנטו, או עם שם המותג שלא כתוב NAOR ROYAL TOURS, נדחה.',
      inputSchema: {
        type: 'object',
        required: ['deliverable'],
        properties: {
          deliverable: { type: 'string', enum: DELIVERABLES.map(d => d.key) },
          text: { type: 'string', description: 'הטקסט המלא של התוצר, כפי שיוצא ללקוחות' },
          file: { type: 'string', description: 'נתיב הקובץ (ריל או PDF)' },
        },
      },
    })
    await $.tool.register({
      name: 'team_status',
      title: 'הדיל הפעיל והצוות',
      isDeferred: false,
      isReadOnly: true,
      description:
        `מחזיר את הדיל הפעיל של ${BRAND} מ-deal-board.md, מה מוכן ומה לא, והיכן שמורים התוצרים שכבר מוכנים. ` +
        'קראו לו במקום לבקש מהמשתמש להעתיק פרטים משיחה אחרת.',
      inputSchema: { type: 'object', properties: {} },
    })

    await $.command.register({
      name: 'agent',
      description: 'קובע את התפקיד של השיחה הזו בצוות: דילים, תוכן, סרטונים או מכירות',
      argumentHint: 'דילים | תוכן | סרטונים | מכירות',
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
    if (!word) {
      const role = await read($, roleAtom)
      return {
        text: role
          ? `השיחה הזו היא ${roleInfo(role).name}. להחלפה: /agent ${ROLES.map(r => r.short).join(' | ')}`
          : `לשיחה הזו עוד אין תפקיד. כתבו למשל: /agent תוכן (${ROLES.map(r => r.short).join(' | ')})`,
      }
    }
    const role = roleFromWord(word)
    if (!role) return { text: `לא הכרתי את התפקיד "${word}". אפשר: ${ROLES.map(r => r.short).join(' | ')}` }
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
      if (role === 'deals' && APPROVE.test(e.text)) {
        approvedAt = Date.now()
        context.push(
          'המשתמש אישר עכשיו את הדיל. קרא מיד לכלי team_approve_deal עם כל פרטי הדיל המאושר מהשיחה הזו ' +
            '(כולל מחיר נטו ותאריך הביטול החינם האמיתי). הכלי ישמור ב-deal-board.md וישלח לסוכן התוכן ולסוכן הסרטונים.',
        )
      }
    }
    if (role) context.unshift(roleBrief(role))
    if (context.length === 0) return next(e)

    return next({ ...e, context: [...(e.context ?? []), ...context] })
  })

  // ---------- the tools ----------

  on('tool.run', { tool: 'mcp__naor-team__team_status' }, async $ => {
    await poll($)
    const role = await read($, roleAtom)
    const team = await read($, teamAtom)
    const board = readBoard(team.board)
    const out = board.dealId ? paths().out(board.dealId) : ''
    const files = out && (await $.fs.exists(out)) ? (await $.fs.list(out)).map(f => `${out}/${f.name}`) : []
    const agents = ROLES.map(r => {
      const a = team.agents[r.role]
      const online = a && Date.now() - a.updatedAt < ONLINE_MS
      return `${r.name}: ${online ? (a!.status === 'busy' ? 'עובד' : a!.status === 'waiting' ? 'ממתין למשתמש' : 'פנוי') : 'לא מחובר'}`
    })
    const text =
      (team.board ? (role === 'deals' ? team.board : withoutNet(team.board)) : 'deal-board.md ריק: אין עדיין דיל מאושר.') +
      `\n\n## הצוות\n${agents.join('\n')}` +
      (files.length ? `\n\n## תוצרים שמורים\n${files.join('\n')}` : '') +
      (role && role !== 'deals' ? '\n\n(מחיר הנטו הוסתר: הוא לא מגיע ללקוחות.)' : '')
    return { result: text }
  })

  on('tool.run', { tool: 'mcp__naor-team__team_approve_deal' }, async ($, e) => {
    const role = await read($, roleAtom)
    if (role !== 'deals') return { deny: 'רק סוכן הדילים מאשר דילים. בשיחה של סוכן הדילים כתבו /agent דילים.' }
    if (!approvedAt || Date.now() - approvedAt > APPROVAL_WINDOW_MS) {
      return { deny: 'המשתמש עוד לא כתב "מאשר את הדיל" בשיחה הזו. מחכים לאישור שלו לפני ששומרים ושולחים לצוות.' }
    }
    const input = e as unknown as DealInput
    if (!input.destination || !input.client_price) return { deny: 'חסרים יעד ומחיר ללקוח.' }

    const dealId = newDealId(Date.now())
    const status = 'מאושר · סוכן התוכן וסוכן הסרטונים בעבודה'
    const text = buildBoard(input, dealId, status)
    await change($, paths().board, () => text)
    boardText = text
    approvedAt = 0

    const dealLine = [input.destination, input.dates].filter(Boolean).join(' · ')
    for (const n of noticesOnApprove(dealLine)) await send($, 'deals', n.to, n.kind, n.text, dealId)
    await poll($)

    const cancel = input.free_cancellation_real_date ? minusOneDay(input.free_cancellation_real_date) : undefined
    return {
      result:
        `הדיל נשמר ב-deal-board.md (מזהה ${dealId}). נשלחה הודעה "יש דיל חדש, תתחילו" לסוכן התוכן ולסוכן הסרטונים.` +
        (cancel
          ? cancel.isShifted
            ? ` ביטול חינם נכתב ${cancel.text} (יום לפני התאריך האמיתי).`
            : ` לא זיהיתי את תאריך הביטול, אז הוא נכתב כפי שנשלח: ${cancel.text}. כדאי לבדוק.`
          : ' לא נשלח תאריך ביטול חינם.'),
    }
  })

  on('tool.run', { tool: 'mcp__naor-team__team_mark_done' }, async ($, e) => {
    const role = await read($, roleAtom)
    if (!role) return { deny: 'לשיחה הזו אין תפקיד בצוות. כתבו /agent ותפקיד.' }
    const input = e as unknown as { deliverable?: string; text?: string; file?: string }
    const d = deliverableFrom(input.deliverable ?? '')
    if (!d) return { deny: 'לא זיהיתי את התוצר. אפשר: whatsapp, instagram, tiktok, reel, pdf.' }
    if (d.owner !== role) {
      return { deny: `${d.name} שייך ל${roleInfo(d.owner).name}, לא ל${roleInfo(role).name}.` }
    }
    await poll($)
    const board = readBoard(boardText)
    if (!board.dealId) return { deny: 'אין דיל מאושר ב-deal-board.md. מחכים שסוכן הדילים יאשר דיל.' }

    let where = ''
    if (input.text && input.text.trim()) {
      const problem = clientTextProblem(input.text, netOf(board))
      if (problem) return { deny: `${problem} תקנו ושלחו שוב.` }
      where = `${paths().out(board.dealId)}/${d.key}.md`
      await $.fs.write(where, input.text.trim() + '\n')
    }
    if (input.file && input.file.trim()) {
      const f = input.file.trim()
      const abs = f.startsWith('/') ? f : `${(await $.session.cwd()).replace(/\/+$/, '')}/${f}`
      if (!(await $.fs.exists(abs))) return { deny: `הקובץ ${abs} לא נמצא.` }
      where = where ? `${where} · ${abs}` : abs
    }
    if (!where) {
      return { deny: d.isText ? 'שלחו ב-text את הטקסט המלא של התוצר.' : 'שלחו ב-file את נתיב הקובץ.' }
    }

    const next = await change($, paths().board, text =>
      markDone(text, d.key, n => (n === DELIVERABLES.length ? '🎉 כל התוצרים מוכנים' : `בעבודה · ${n}/${DELIVERABLES.length} תוצרים מוכנים`)),
    )
    boardText = next ?? boardText
    const after = readBoard(boardText)
    const isAllDone = DELIVERABLES.every(x => after.done[x.key])
    const dealLine = [after.fields['יעד'], after.fields['תאריכים']].filter(Boolean).join(' · ')
    const notices = noticesOnDone(d.key, dealLine, where, isAllDone)
    for (const n of notices) await send($, role, n.to, n.kind, n.text, board.dealId)
    if (notices.length === 0) await logOnly($, role, `✅ ${d.name} מוכן`, board.dealId)
    await poll($)

    const told = [...new Set(notices.map(n => roleInfo(n.to).name))]
    return {
      result:
        `${d.name} סומן כמוכן ב-deal-board.md (נשמר ב: ${where}).` +
        (told.length ? ` עדכנתי את: ${told.join(', ')}.` : '') +
        (isAllDone ? ' 🎉 כל התוצרים של הדיל מוכנים.' : ''),
    }
  })

  // No file this team writes may carry the net price, but the board.
  on('tool.call', async ($, e, next) => {
    if (e.tool !== 'Write' && e.tool !== 'Edit') return next(e)
    const net$ = netPattern(netOf(readBoard(boardText)))
    if (!net$) return next(e)
    const input = e as unknown as { file_path?: string; content?: string; new_string?: string; edits?: { new_string?: string }[] }
    const path = input.file_path ?? ''
    if (/deal-board\.md$|\/\.naor-team\//.test(path)) return next(e)
    const text = [input.content, input.new_string, ...(input.edits ?? []).map(x => x.new_string)].filter(Boolean).join('\n')
    if (net$.test(text)) {
      return {
        deny: `הקובץ ${path} כולל את מחיר הנטו של הדיל הפעיל. מחיר הנטו נשאר רק ב-deal-board.md ולעולם לא מגיע ללקוח: השתמשו במחיר ללקוח.`,
      }
    }
    return next(e)
  })

  // ---------- the pane ----------

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const team = await read($, teamAtom)
    const me = await read($, roleAtom)
    const board = readBoard(team.board)
    const done = DELIVERABLES.filter(d => board.done[d.key]).length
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
      if (!board.dealId) return role === 'deals' ? 'מחפש ומכין דיל לאישור' : 'מחכה לדיל מאושר'
      if (role === 'deals') {
        return done === DELIVERABLES.length ? 'הדיל מוכן לשיווק 🎉' : 'הדיל אושר · הצוות עובד עליו'
      }
      const mine = DELIVERABLES.filter(d => d.owner === role)
      const open = mine.filter(d => !board.done[d.key])
      if (open.length === 0) return 'סיים את החלק שלו ✓'
      if (role === 'sales' && !board.done.whatsapp) return 'מחכה להודעת הוואטסאפ מסוכן התוכן'
      return `${status === 'busy' ? 'עובד על' : 'נשאר'}: ${open.map(d => d.name).join(', ')}`
    }

    if (e.props.placement === 'widget') {
      const busy = ROLES.filter(r => stateOf(r.role).status === 'busy').map(r => r.icon).join(' ')
      return (
        <Box flexDirection="column" alignItems="flex-end" padding={1} backgroundColor={C.black}>
          {T(board.fields['יעד'] ?? 'אין דיל מאושר', C.cream, 'footnote', 'semibold')}
          {T(`תוצרים ${done}/${DELIVERABLES.length}`, C.caramel, 'body', 'bold')}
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
          : T('בלי תפקיד · כתבו /agent תוכן', C.amber, 'footnote', 'semibold')}
      </Box>
    )

    const dealCard = (
      <Box
        flexDirection="column"
        alignItems="flex-end"
        paddingX={2}
        paddingY={1}
        backgroundColor={C.white}
        borderStyle="round"
        borderColor={C.caramel}
      >
        {T('הדיל הפעיל', C.caramelDeep, 'caption', 'semibold')}
        {board.dealId ? (
          <Box flexDirection="column" alignItems="flex-end">
            {T(board.fields['יעד'] ?? '—', C.black, 'heading', 'bold')}
            {T(
              [board.fields['תאריכים'], board.fields['מחיר ללקוח']].filter(Boolean).join(' · ') || '—',
              C.ink,
              'footnote',
            )}
            {T(
              `${done}/${DELIVERABLES.length} תוצרים מוכנים · ${board.dealId}`,
              done === DELIVERABLES.length ? C.green : C.caramelDeep,
              'caption',
              'semibold',
            )}
          </Box>
        ) : (
          T('אין עדיין דיל מאושר. בשיחה של סוכן הדילים כתבו "מאשר את הדיל".', C.muted, 'footnote')
        )}
      </Box>
    )

    const cards = ROLES.map(r => {
      const s = stateOf(r.role)
      const mine = DELIVERABLES.filter(d => d.owner === r.role)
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
          {mine.length > 0 && board.dealId && (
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
                const from = m.from === 'system' ? 'מערכת' : roleInfo(m.from).short
                const to = roleInfo(m.to).short
                const first = (m.text.split('\n')[0] ?? '').slice(0, 90)
                return T(`${israelTime(m.at)} · ${from}${m.from !== m.to ? ` ← ${to}` : ''}: ${first}`, C.ink, 'caption')
              })}
      </Box>
    )

    return (
      <Box flexDirection="column" gap={1} padding={1} backgroundColor={C.cream}>
        {header}
        {meRow}
        {dealCard}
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
