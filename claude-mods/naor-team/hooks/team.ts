// Pure logic of the NAOR ROYAL TOURS team: roles, the board's text, the
// rules a client-facing text must pass, and who is told what when.

import type { Role } from '../types'

export const BRAND = 'NAOR ROYAL TOURS'

export const ROLES: { role: Role; name: string; short: string; icon: string; aliases: RegExp }[] = [
  { role: 'deals', name: 'סוכן הדילים', short: 'דילים', icon: '🧭', aliases: /^(deals?|דיל|דילים|הדילים)$/i },
  { role: 'content', name: 'סוכן התוכן', short: 'תוכן', icon: '✍️', aliases: /^(content|תוכן|התוכן)$/i },
  { role: 'video', name: 'סוכן הסרטונים', short: 'סרטונים', icon: '🎬', aliases: /^(video|videos|סרטון|סרטונים|הסרטונים|וידאו)$/i },
  { role: 'sales', name: 'סוכן המכירות', short: 'מכירות', icon: '🤝', aliases: /^(sales?|מכירות|המכירות)$/i },
]

export const roleInfo = (role: Role) => ROLES.find(r => r.role === role)!

export function roleFromWord(word: string): Role | null {
  const w = word.trim().replace(/^סוכן\s+/, '')
  return ROLES.find(r => r.aliases.test(w))?.role ?? null
}

/** "אתה סוכן התוכן" and the like, at the start of a prompt. */
export function roleFromIntro(text: string): Role | null {
  const m = text.match(/^\s*(?:אתה|את|תהיה|תהיי)\s+(?:ה)?סוכן\s+(ה?(?:דילים|תוכן|סרטונים|מכירות))/)
  return m ? roleFromWord(m[1]!) : null
}

export const APPROVE = /מאשר(?:ת)?\s+את\s+הדיל/

export type Deliverable = {
  key: 'whatsapp' | 'instagram' | 'tiktok' | 'reel' | 'pdf'
  name: string
  owner: Role
  isText: boolean
  match: RegExp
}

export const DELIVERABLES: Deliverable[] = [
  { key: 'whatsapp', name: 'הודעת וואטסאפ', owner: 'content', isText: true, match: /וואטסאפ|ווטסאפ|whatsapp/i },
  { key: 'instagram', name: 'כיתוב לאינסטגרם', owner: 'content', isText: true, match: /אינסטגרם|instagram/i },
  { key: 'tiktok', name: 'כיתוב לטיקטוק', owner: 'content', isText: true, match: /טיקטוק|tiktok/i },
  { key: 'reel', name: 'סרטון ריל', owner: 'video', isText: false, match: /ריל|reel|סרטון/i },
  { key: 'pdf', name: 'הצעת מחיר PDF', owner: 'sales', isText: false, match: /pdf|הצעת מחיר/i },
]

export const deliverableFrom = (word: string) =>
  DELIVERABLES.find(d => d.key === word.trim().toLowerCase() || d.name === word.trim()) ??
  DELIVERABLES.find(d => d.match.test(word)) ??
  null

// ---------- the board ----------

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
}

export type Board = {
  dealId?: string
  fields: Record<string, string>
  done: Record<Deliverable['key'], boolean>
}

const clean = (s: string) =>
  s.replace(/\*\*|__|`/g, '').replace(/^\s*(?:[-*+•]|\d+[.)])\s+/, '').trim()

export function readBoard(text: string): Board {
  const fields: Record<string, string> = {}
  const done = Object.fromEntries(DELIVERABLES.map(d => [d.key, false])) as Board['done']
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
      const d = DELIVERABLES.find(x => x.match.test(line))
      if (d) {
        done[d.key] = /^\[[xX✓✔]\]|✅/.test(line)
        continue
      }
    }
    const colon = line.search(/[:：]/)
    if (colon <= 0) continue
    const key = line.slice(0, colon).trim()
    const value = line.slice(colon + 1).trim()
    if (value && !/^[-–—_.?]+$/.test(value) && fields[key] === undefined) fields[key] = value
  }
  return { dealId: fields['מזהה דיל'], fields, done }
}

export const netOf = (board: Board) =>
  Object.entries(board.fields).find(([k]) => /נטו/.test(k))?.[1]

/** The board for the eyes of agents that write to clients: no net price. */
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

export function buildBoard(deal: DealInput, dealId: string, status: string): string {
  const cancel = deal.free_cancellation_real_date
    ? minusOneDay(deal.free_cancellation_real_date).text
    : ''
  const v = (s?: string | number) => (s === undefined || s === null ? '' : String(s).trim())
  return `# ${BRAND} – הדיל הפעיל

> הקובץ הזה משותף לכל צוות הסוכנים. הפאנלים ליד השיחות מתעדכנים לבד בכל שמירה.
> מחיר הנטו נשאר כאן בלבד: הוא לא מוצג בפאנל ואסור שיגיע ללקוח.
> ביטול חינם נכתב יום אחד לפני התאריך האמיתי.

## פרטי הדיל
- מזהה דיל: ${dealId}
- יעד: ${v(deal.destination)}
- תאריכים: ${v(deal.dates)}
- מלון: ${v(deal.hotel)}
- כוכבים: ${v(deal.stars)}
- חברת תעופה: ${v(deal.airline)}
- טיסת הלוך: ${v(deal.outbound)}
- טיסת חזור: ${v(deal.inbound)}
- מחיר ללקוח: ${v(deal.client_price)}
- מחיר נטו: ${v(deal.net_price)}
- ביטול חינם עד: ${cancel}
- סטטוס: ${status}

## תוצרים
${DELIVERABLES.map(d => `- [ ] ${d.name}`).join('\n')}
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
  const count = Object.values(readBoard(out).done).filter(Boolean).length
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

export function noticesOnApprove(dealLine: string): Notice[] {
  return [
    {
      to: 'content',
      kind: 'start',
      text:
        `📣 יש דיל חדש, תתחילו! ${dealLine}\n` +
        'אתה סוכן התוכן. הכן: הודעת וואטסאפ, כיתוב לאינסטגרם וכיתוב לטיקטוק.\n' +
        'את פרטי הדיל קרא עם הכלי team_status (בלי לבקש מהמשתמש להעתיק). ' +
        'כל תוצר שמוכן: קרא ל-team_mark_done עם הטקסט המלא שלו, והסוכן הבא יקבל עדכון לבד.',
    },
    {
      to: 'video',
      kind: 'start',
      text:
        `📣 יש דיל חדש, תתחילו! ${dealLine}\n` +
        'אתה סוכן הסרטונים. הכן את סרטון הריל לדיל.\n' +
        'את פרטי הדיל קרא עם הכלי team_status. כשהריל מוכן: קרא ל-team_mark_done עם reel ונתיב הקובץ.',
    },
  ]
}

export function noticesOnDone(key: Deliverable['key'], dealLine: string, where: string, isAllDone: boolean): Notice[] {
  const out: Notice[] = []
  switch (key) {
    case 'whatsapp':
      out.push({
        to: 'sales',
        kind: 'start',
        text:
          `📣 הודעת הוואטסאפ מוכנה – תתחילו! ${dealLine}\n` +
          `ההודעה שמורה ב: ${where}\n` +
          'אתה סוכן המכירות. הכן הצעת מחיר PDF ללקוח (מחיר ללקוח בלבד, אף פעם לא נטו) והתחל במכירה. ' +
          'את פרטי הדיל קרא עם team_status. כשה-PDF מוכן: קרא ל-team_mark_done עם pdf ונתיב הקובץ.',
      })
      break
    case 'instagram':
    case 'tiktok':
      out.push({
        to: 'video',
        kind: 'info',
        text: `ℹ️ ${key === 'instagram' ? 'הכיתוב לאינסטגרם' : 'הכיתוב לטיקטוק'} מוכן (${where}) – אפשר להצמיד אותו לריל.`,
      })
      break
    case 'reel':
      out.push({ to: 'sales', kind: 'info', text: `🎬 סרטון הריל מוכן: ${where}. אפשר לשלוח אותו ללקוחות יחד עם ההצעה.` })
      out.push({ to: 'content', kind: 'info', text: `🎬 סרטון הריל מוכן: ${where}.` })
      break
    case 'pdf':
      out.push({ to: 'deals', kind: 'info', text: `📄 הצעת המחיר PDF מוכנה: ${where}.` })
      break
  }
  if (isAllDone) {
    out.push({ to: 'deals', kind: 'info', text: `🎉 כל 5 התוצרים של הדיל מוכנים! ${dealLine}` })
  }
  return out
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

export function newDealId(ms: number): string {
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
    return `D-${p('year')}${p('month')}${p('day')}-${p('hour')}${p('minute')}`
  } catch {
    return `D-${ms}`
  }
}

export const roleBrief = (role: Role): string => {
  const base =
    `חוקי ${BRAND} (קבועים): מחיר הנטו לעולם לא מוצג ללקוח. כל טקסט ללקוחות בעברית. ` +
    `שם המותג תמיד באנגלית: ${BRAND}. את הדיל הפעיל קוראים עם team_status, לא מבקשים מהמשתמש להעתיק בין שיחות.`
  switch (role) {
    case 'deals':
      return (
        `בשיחה הזו אתה סוכן הדילים של ${BRAND}. ` +
        'כשהמשתמש כותב "מאשר את הדיל", קרא ל-team_approve_deal עם כל פרטי הדיל המאושר. ' +
        base
      )
    case 'content':
      return (
        `בשיחה הזו אתה סוכן התוכן של ${BRAND}: הודעת וואטסאפ, כיתוב לאינסטגרם, כיתוב לטיקטוק. ` +
        'כל תוצר שמוכן: team_mark_done עם הטקסט המלא. ' +
        base
      )
    case 'video':
      return `בשיחה הזו אתה סוכן הסרטונים של ${BRAND}: סרטון ריל לדיל. כשהוא מוכן: team_mark_done עם reel ונתיב הקובץ. ` + base
    case 'sales':
      return `בשיחה הזו אתה סוכן המכירות של ${BRAND}: הצעת מחיר PDF ומכירה. כשה-PDF מוכן: team_mark_done עם pdf ונתיב הקובץ. ` + base
  }
}
