// Pure logic of the NAOR ROYAL TOURS team: roles, the boards' text, the
// rules a client-facing text must pass, and who is told what when.
//
// Two kinds of work leave the deals agent, each with a board of its own:
// - a deal for the network (deal-board.md): approved → the content agent;
// - a quote for one client (quote-board.md): the person says "זה הצעה ללקוח",
//   approves → the quotes agent. Most deals never need the quotes agent.

import type { Kind, Role } from '../types'

export const BRAND = 'NAOR ROYAL TOURS'

export const ROLES: { role: Role; name: string; short: string; icon: string; aliases: RegExp }[] = [
  { role: 'deals', name: 'סוכן הדילים', short: 'דילים', icon: '🧭', aliases: /^(deals?|דיל|דילים|הדילים)$/i },
  { role: 'content', name: 'סוכן התוכן', short: 'תוכן', icon: '✍️', aliases: /^(content|תוכן|התוכן|תוכן לרשת)$/i },
  {
    role: 'quotes',
    name: 'סוכן ההצעות',
    short: 'הצעות',
    icon: '📄',
    aliases: /^(quotes?|הצעה|הצעות|ההצעות|הצעות מחיר|sales?|מכירות|המכירות)$/i,
  },
]

export const roleInfo = (role: Role) => ROLES.find(r => r.role === role)!

/** A role stored by an earlier version ('sales', 'video') is read as today's. */
export function normalizeRole(value: unknown): Role | null {
  if (value === 'deals' || value === 'content' || value === 'quotes') return value
  if (value === 'sales') return 'quotes'
  return null
}

export function roleFromWord(word: string): Role | null {
  const w = word.trim().replace(/^סוכן\s+/, '')
  return ROLES.find(r => r.aliases.test(w))?.role ?? null
}

/** "אתה סוכן התוכן" and the like, at the start of a prompt. */
export function roleFromIntro(text: string): Role | null {
  const m = text.match(/^\s*(?:אתה|את|תהיה|תהיי)\s+(?:ה)?סוכן\s+(ה?(?:דילים|תוכן|הצעות|מכירות))/)
  return m ? roleFromWord(m[1]!) : null
}

/** The person's approval: "אישור", "מאשר", "מאשר את הדיל / את ההצעה". */
export function isApproval(text: string): boolean {
  return (
    /^\s*(?:אישור|מאשר(?:ת)?|מאושר(?:ת)?)(?:[\s,.!:;]|$)/.test(text) ||
    /מאשר(?:ת)?\s+את\s+ה(?:דיל|הצעה)/.test(text)
  )
}

/** "זה הצעה ללקוח": the next approval goes to the quotes agent. */
export const QUOTE_MODE = /הצעה\s+ללקוח|הצעת\s+מחיר\s+ללקוח/
/** "זה דיל לרשת" / "לא הצעה ללקוח": back to a deal for the network. */
export const DEAL_MODE = /דיל\s+לרשת|לא\s+הצעה\s+ללקוח|זה\s+לא\s+הצעה/

export const KIND_NAME: Record<Kind, string> = { deal: 'דיל לרשת', quote: 'הצעה ללקוח' }

export type Deliverable = {
  key: 'whatsapp' | 'instagram' | 'tiktok' | 'reel' | 'pdf'
  name: string
  owner: Role
  kind: Kind
  isText: boolean
  match: RegExp
}

export const DELIVERABLES: Deliverable[] = [
  { key: 'whatsapp', name: 'הודעת וואטסאפ', owner: 'content', kind: 'deal', isText: true, match: /וואטסאפ|ווטסאפ|whatsapp/i },
  { key: 'instagram', name: 'כיתוב לאינסטגרם', owner: 'content', kind: 'deal', isText: true, match: /אינסטגרם|instagram/i },
  { key: 'tiktok', name: 'כיתוב לטיקטוק', owner: 'content', kind: 'deal', isText: true, match: /טיקטוק|tiktok/i },
  { key: 'reel', name: 'סרטון ריל', owner: 'content', kind: 'deal', isText: false, match: /ריל|reel|סרטון/i },
  { key: 'pdf', name: 'הצעת מחיר ללקוח', owner: 'quotes', kind: 'quote', isText: false, match: /pdf|הצעת מחיר/i },
]

export const deliverablesOf = (kind: Kind) => DELIVERABLES.filter(d => d.kind === kind)

export const deliverableFrom = (word: string) =>
  DELIVERABLES.find(d => d.key === word.trim().toLowerCase() || d.name === word.trim()) ??
  DELIVERABLES.find(d => d.match.test(word)) ??
  null

export const BOARD_FILE: Record<Kind, string> = { deal: 'deal-board.md', quote: 'quote-board.md' }

/** Which board a role works from. Deals sees both. */
export const kindsOf = (role: Role): Kind[] =>
  role === 'deals' ? ['deal', 'quote'] : role === 'content' ? ['deal'] : ['quote']

// ---------- the boards ----------

export type DealInput = {
  destination: string
  dates?: string
  hotel?: string
  stars?: string | number
  airline?: string
  outbound?: string
  inbound?: string
  client_price: string
  net_price?: string
  free_cancellation_real_date?: string
  client_name?: string
  travelers?: string
  notes?: string
}

export type Board = {
  dealId?: string
  kind: Kind
  fields: Record<string, string>
  done: Record<Deliverable['key'], boolean>
}

const clean = (s: string) =>
  s.replace(/\*\*|__|`/g, '').replace(/^\s*(?:[-*+•]|\d+[.)])\s+/, '').trim()

export function readBoard(text: string, kind: Kind = 'deal'): Board {
  const fields: Record<string, string> = {}
  const done = Object.fromEntries(DELIVERABLES.map(d => [d.key, false])) as Board['done']
  const mine = deliverablesOf(kind)
  let section = ''
  for (const raw of text.split(/\r?\n/)) {
    const h = raw.match(/^\s*#{1,6}\s+(.*)$/)
    if (h) {
      section = h[1] ?? ''
      continue
    }
    if (/^\s*>/.test(raw)) continue
    const line = clean(raw)
    if (!line) continue
    const isBox = /^\[[ xX✓✔]\]/.test(line)
    if (isBox || /תוצר/.test(section)) {
      const d = mine.find(x => x.match.test(line))
      if (d) {
        done[d.key] = /^\[[xX✓✔]\]|✅/.test(line)
        continue
      }
      if (isBox) continue
    }
    const colon = line.search(/[:：]/)
    if (colon <= 0) continue
    const key = line.slice(0, colon).trim()
    const value = line.slice(colon + 1).trim()
    if (value && !/^[-–—_.?]+$/.test(value) && fields[key] === undefined) fields[key] = value
  }
  return { dealId: fields['מזהה דיל'] ?? fields['מזהה הצעה'], kind, fields, done }
}

export const doneCount = (board: Board) => deliverablesOf(board.kind).filter(d => board.done[d.key]).length
export const isAllDone = (board: Board) => doneCount(board) === deliverablesOf(board.kind).length

export const netOf = (board: Board) =>
  Object.entries(board.fields).find(([k]) => /נטו/.test(k))?.[1]

/** A board for the eyes of agents that write to clients: no net price. */
export const withoutNet = (text: string) =>
  text
    .split(/\r?\n/)
    .filter(l => !/נטו/.test(l.split(/[:：]/)[0] ?? ''))
    .join('\n')

export function minusOneDay(date: string): { text: string; isShifted: boolean } {
  const m = date.match(/(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?/)
  if (!m) return { text: date, isShifted: false }
  const day = Number(m[1])
  const month = Number(m[2])
  const year = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : 2001
  const d = new Date(Date.UTC(year, month - 1, day))
  if (d.getUTCMonth() !== month - 1) return { text: date, isShifted: false }
  d.setUTCDate(d.getUTCDate() - 1)
  const out = m[3]
    ? `${d.getUTCDate()}.${d.getUTCMonth() + 1}.${d.getUTCFullYear()}`
    : `${d.getUTCDate()}.${d.getUTCMonth() + 1}`
  return { text: date.replace(m[0], out), isShifted: true }
}

export function buildBoard(deal: DealInput, dealId: string, status: string, kind: Kind = 'deal'): string {
  const cancel = deal.free_cancellation_real_date
    ? minusOneDay(deal.free_cancellation_real_date).text
    : ''
  const v = (s?: string | number) => (s === undefined || s === null ? '' : String(s).trim())
  const isQuote = kind === 'quote'
  return `# ${BRAND} – ${isQuote ? 'הצעה ללקוח' : 'הדיל הפעיל'}

> ${isQuote ? 'הקובץ הזה משותף לסוכן הדילים ולסוכן ההצעות.' : 'הקובץ הזה משותף לסוכן הדילים ולסוכן התוכן.'} הפאנלים ליד השיחות מתעדכנים לבד בכל שמירה.
> מחיר הנטו נשאר כאן בלבד: הוא לא מוצג בפאנל ואסור שיגיע ללקוח.
> ביטול חינם נכתב יום אחד לפני התאריך האמיתי.

## פרטי ${isQuote ? 'ההצעה' : 'הדיל'}
- ${isQuote ? 'מזהה הצעה' : 'מזהה דיל'}: ${dealId}
- סוג: ${KIND_NAME[kind]}
${isQuote ? `- לקוח: ${v(deal.client_name)}\n- נוסעים: ${v(deal.travelers)}\n` : ''}- יעד: ${v(deal.destination)}
- תאריכים: ${v(deal.dates)}
- מלון: ${v(deal.hotel)}
- כוכבים: ${v(deal.stars)}
- חברת תעופה: ${v(deal.airline)}
- טיסת הלוך: ${v(deal.outbound)}
- טיסת חזור: ${v(deal.inbound)}
- מחיר ללקוח: ${v(deal.client_price)}
- מחיר נטו: ${v(deal.net_price)}
- ביטול חינם עד: ${cancel}
${deal.notes ? `- הערות: ${v(deal.notes)}\n` : ''}- סטטוס: ${status}

## תוצרים
${deliverablesOf(kind).map(d => `- [ ] ${d.name}`).join('\n')}
`
}

/** Marks one deliverable done and rewrites the status line. */
export function markDone(text: string, key: Deliverable['key'], status: (doneCount: number) => string): string {
  const d = DELIVERABLES.find(x => x.key === key)!
  let section = ''
  let marked = false
  const lines = text.split(/\r?\n/).map(raw => {
    const h = raw.match(/^\s*#{1,6}\s+(.*)$/)
    if (h) section = h[1] ?? ''
    const isItem = /^\s*[-*+]\s*\[[ xX✓✔]\]/.test(raw) || (/תוצר/.test(section) && /^\s*[-*+]\s/.test(raw))
    if (!marked && isItem && d.match.test(raw)) {
      marked = true
      return `- [x] ${d.name}`
    }
    return raw
  })
  if (!marked) {
    const at = lines.findIndex(l => /^\s*#{1,6}\s+.*תוצר/.test(l))
    if (at >= 0) lines.splice(at + 1, 0, `- [x] ${d.name}`)
    else lines.push('', '## תוצרים', `- [x] ${d.name}`)
  }
  let out = lines.join('\n')
  const count = doneCount(readBoard(out, d.kind))
  out = out.replace(/^(\s*[-*+]\s*(?:\*\*)?סטטוס(?:\*\*)?\s*[:：]).*$/m, `$1 ${status(count)}`)
  return out
}

// ---------- the client rules ----------

export function netPattern(net?: string): RegExp | null {
  if (!net) return null
  const digits = net.replace(/\D/g, '')
  if (digits.length < 3) return null
  return new RegExp(`(?<!\\d)${digits.split('').join('[,.\\s\\u00a0\\u202f]?')}(?!\\d)`)
}

/** Why a text may not reach a client, or null when it may. */
export function clientTextProblem(text: string, net?: string): string | null {
  const net$ = netPattern(net)
  if (net$ && net$.test(text)) {
    return `הטקסט כולל את מחיר הנטו (${net}). מחיר הנטו לעולם לא מוצג ללקוח: השתמשו רק במחיר ללקוח.`
  }
  if (/נאור\s*רו?יאל|נאור\s*טורס/.test(text)) {
    return `שם המותג נכתב בעברית. כותבים אותו תמיד באנגלית: ${BRAND}.`
  }
  // A hashtag (#NAORROYALTOURS) is the brand in English too.
  const wrong = text.match(/(?<!#)naor\s*royal\s*tours/gi)?.find(m => m !== BRAND)
  if (wrong) return `שם המותג נכתב "${wrong}". כותבים אותו תמיד כך: ${BRAND}.`
  const hebrew = (text.match(/[֐-׿]/g) ?? []).length
  const latin = (text.replace(/#?naor\s*royal\s*tours/gi, '').match(/[A-Za-z]/g) ?? []).length
  if (hebrew === 0 || latin > hebrew) {
    return 'הטקסט ללקוחות צריך להיות בעברית (שם המותג, שמות מלונות וחברות תעופה באנגלית זה בסדר).'
  }
  return null
}

// ---------- who is told what ----------

export type Notice = { to: Role; kind: 'start' | 'info'; text: string }

export function noticesOnApprove(kind: Kind, dealLine: string): Notice[] {
  if (kind === 'quote') {
    return [
      {
        to: 'quotes',
        kind: 'start',
        text:
          `📣 הצעה ללקוח אושרה, תתחיל! ${dealLine}\n` +
          'אתה סוכן ההצעות. הכן הצעת מחיר מעוצבת ללקוח (מחיר ללקוח בלבד, אף פעם לא נטו).\n' +
          'את פרטי ההצעה קרא עם הכלי team_status (בלי לבקש מהמשתמש להעתיק). ' +
          'כשההצעה מוכנה: קרא ל-team_mark_done עם pdf ונתיב הקובץ, וסוכן הדילים יקבל עדכון לבד.',
      },
    ]
  }
  return [
    {
      to: 'content',
      kind: 'start',
      text:
        `📣 יש דיל חדש, תתחיל! ${dealLine}\n` +
        'אתה סוכן התוכן. הכן: הודעת וואטסאפ, כיתוב לאינסטגרם, כיתוב לטיקטוק וסרטון ריל.\n' +
        'את פרטי הדיל קרא עם הכלי team_status (בלי לבקש מהמשתמש להעתיק). ' +
        'כל תוצר שמוכן: קרא ל-team_mark_done (טקסט מלא, או נתיב הקובץ לריל).',
    },
  ]
}

export function noticesOnDone(key: Deliverable['key'], dealLine: string, where: string, isAllDone: boolean): Notice[] {
  if (key === 'pdf') return [{ to: 'deals', kind: 'info', text: `📄 הצעת המחיר ללקוח מוכנה: ${where}. ${dealLine}` }]
  if (isAllDone) return [{ to: 'deals', kind: 'info', text: `🎉 כל התוכן לדיל מוכן (וואטסאפ, אינסטגרם, טיקטוק, ריל)! ${dealLine}` }]
  return []
}

export function israelTime(ms: number, withSeconds = false): string {
  try {
    return new Date(ms).toLocaleTimeString('he-IL', {
      hour: '2-digit',
      minute: '2-digit',
      ...(withSeconds ? { second: '2-digit' } : {}),
      timeZone: 'Asia/Jerusalem',
    })
  } catch {
    const d = new Date(ms)
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
}

/** D-… for a deal, Q-… for a quote. */
export function newDealId(ms: number, kind: Kind = 'deal'): string {
  const prefix = kind === 'quote' ? 'Q' : 'D'
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jerusalem',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date(ms))
    const p = (t: string) => parts.find(x => x.type === t)?.value ?? ''
    return `${prefix}-${p('year')}${p('month')}${p('day')}-${p('hour')}${p('minute')}`
  } catch {
    return `${prefix}-${ms}`
  }
}

export const kindOfId = (id: string): Kind => (id.startsWith('Q-') ? 'quote' : 'deal')

export const roleBrief = (role: Role): string => {
  const base =
    `חוקי ${BRAND} (קבועים): מחיר הנטו לעולם לא מוצג ללקוח. כל טקסט ללקוחות בעברית. ` +
    `שם המותג תמיד באנגלית: ${BRAND}. את העבודה הפעילה קוראים עם team_status, לא מבקשים מהמשתמש להעתיק בין שיחות.`
  switch (role) {
    case 'deals':
      return (
        `בשיחה הזו אתה סוכן הדילים של ${BRAND}. יש שני מסלולים:\n` +
        '1. דיל לרשת (ברירת המחדל): מוצאים דיל ומציגים למשתמש. כשהוא כותב "אישור", קוראים ל-team_approve_deal והדיל עובר לסוכן התוכן.\n' +
        '2. הצעה ללקוח: רק כשהמשתמש אומר "זה הצעה ללקוח". מכינים הצעה ללקוח (שם הלקוח, נוסעים, הדיל) ומציגים לו. ' +
        'כשהוא כותב "אישור", קוראים ל-team_approve_deal וההצעה עוברת לסוכן ההצעות (לא לסוכן התוכן).\n' +
        'לעולם לא קוראים ל-team_approve_deal בלי שהמשתמש כתב אישור. ' +
        'עובדים לפי חוקי הדיל, העמלה ומערכת ההזמנות שב-CLAUDE.md, עם הסקיל naor-travel-agent. ' +
        'אחרי כל העברה: שורה ב-daily-deals-log.md והתראה לטלפון (PushNotification). ' +
        base
      )
    case 'content':
      return (
        `בשיחה הזו אתה סוכן התוכן לרשת של ${BRAND}: הודעת וואטסאפ, כיתוב לאינסטגרם, כיתוב לטיקטוק וסרטון ריל. ` +
        'הווטסאפ לפי המבנה שב-CLAUDE.md. סקילים: naor-royal-marketing, viral-team, naor-deal-video. ' +
        'כל תוצר שמוכן: team_mark_done (טקסט מלא, או נתיב הקובץ לריל). לא מפרסמים כלום בלי אישור של נאור. ' +
        base
      )
    case 'quotes':
      return (
        `בשיחה הזו אתה סוכן ההצעות של ${BRAND}: הצעת מחיר ללקוח, רק להצעות שסוכן הדילים העביר אחרי אישור המשתמש. ` +
        'ה-PDF לפי העיצוב שב-CLAUDE.md, עם הסקיל naor-client-quote. ' +
        'כשההצעה מוכנה: team_mark_done עם pdf ונתיב הקובץ. לא שולחים ללקוח בלי אישור של נאור. ' +
        base
      )
  }
}
