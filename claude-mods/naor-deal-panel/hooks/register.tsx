import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { BoardFile } from '../types'

// NAOR ROYAL TOURS – הדיל הפעיל
// A pane beside the chat that reads deal-board.md from the project folder
// and redraws whenever the file changes. The net price is never shown.

const PANE = 'naor-active-deal'
const TITLE = 'NAOR ROYAL TOURS – הדיל הפעיל'
const FILE = 'deal-board.md'
const POLL_MS = 1500

// Palette: white, cream, caramel, black.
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
}

const EMPTY: BoardFile = { text: '', path: '', mtimeMs: 0, readAt: 0 }
const board = atom({ plugin: 'naor-deal-panel', key: 'board' } as const, EMPTY, {
  shape: 'board-1',
})

export const TEMPLATE = `# NAOR ROYAL TOURS – הדיל הפעיל

> הפאנל שליד השיחה קורא את הקובץ הזה ומתעדכן לבד בכל שמירה.
> כתבו את הערך אחרי הנקודתיים. מחיר הנטו נשאר כאן בלבד ולא מוצג בפאנל.
> ביטול חינם: כתבו תאריך של יום אחד לפני התאריך האמיתי.
> תוצר מוכן: [x] · תוצר שעדיין לא מוכן: [ ]

## פרטי הדיל
- יעד:
- תאריכים:
- מלון:
- כוכבים:
- חברת תעופה:
- טיסת הלוך:
- טיסת חזור:
- מחיר ללקוח:
- מחיר נטו:
- ביטול חינם עד:
- סטטוס:

## תוצרים
- [ ] הודעת וואטסאפ
- [ ] כיתוב לאינסטגרם
- [ ] כיתוב לטיקטוק
- [ ] סרטון ריל
- [ ] הצעת מחיר PDF
`

// ---------- reading the board ----------

export type Deal = {
  destination?: string
  dates?: string
  hotel?: string
  stars?: number
  starsText?: string
  airline?: string
  outbound?: string
  inbound?: string
  price?: string
  cancellation?: string
  status?: string
  deliverables: { name: string; isDone: boolean }[]
}

const FIELDS: [keyof Deal, RegExp][] = [
  ['destination', /^(יעד|היעד)$/],
  ['dates', /^(תאריכים|תאריך|מועד|תאריכי הטיול)$/],
  ['hotel', /^(מלון|המלון|שם המלון)$/],
  ['stars', /^(כוכבים|דירוג|דירוג כוכבים|דירוג המלון)$/],
  ['airline', /^(חברת תעופה|חברת התעופה|איירליין)$/],
  ['outbound', /^(טיסת הלוך|הלוך|טיסה הלוך)$/],
  ['inbound', /^(טיסת חזור|חזור|טיסה חזור)$/],
  ['price', /^(מחיר ללקוח|מחיר|מחיר לאדם|מחיר סופי)$/],
  ['cancellation', /^(ביטול חינם|ביטול חינם עד|ביטול ללא עלות עד|ביטול)$/],
  ['status', /^(סטטוס|מצב)$/],
]

export const DELIVERABLES: { name: string; match: RegExp }[] = [
  { name: 'הודעת וואטסאפ', match: /וואטסאפ|ווטסאפ|whatsapp/i },
  { name: 'כיתוב לאינסטגרם', match: /אינסטגרם|instagram/i },
  { name: 'כיתוב לטיקטוק', match: /טיקטוק|tiktok/i },
  { name: 'סרטון ריל', match: /ריל|reel|סרטון/i },
  { name: 'הצעת מחיר PDF', match: /pdf|הצעת מחיר/i },
]

const PENDING = /\[\s\]|⏳|🕓|🕐|⌛|ממתין|לא מוכן|בעבודה|pending/i
const DONE = /\[[xX✓✔]\]|✅|✔|✓|☑|בוצע|מוכן|הושלם|done/i

const clean = (s: string) =>
  s
    .replace(/\*\*|__|`/g, '')
    .replace(/^\s*(?:[-*+•]|\d+[.)])\s+/, '')
    .trim()

const isPlaceholder = (v: string) => v === '' || /^[-–—_.?]+$/.test(v)

export function parseBoard(text: string): Deal {
  const deal: Deal = { deliverables: [] }
  const seen = new Map<string, boolean>()
  let section = ''

  for (const raw of text.split(/\r?\n/)) {
    const heading = raw.match(/^\s*#{1,6}\s+(.*)$/)
    if (heading) {
      section = heading[1] ?? ''
      continue
    }
    if (/^\s*>/.test(raw)) continue
    const line = clean(raw)
    if (line === '') continue

    const isBox = /^\[[ xX✓✔]\]/.test(line) || /^(✅|⏳|🕓|🕐|☑|✔|✓)/.test(line)
    if (isBox || /תוצר/.test(section)) {
      const item = DELIVERABLES.find(d => d.match.test(line))
      if (item) {
        seen.set(item.name, !PENDING.test(line) && DONE.test(line))
        continue
      }
    }

    const colon = line.search(/[:：]/)
    if (colon <= 0) continue
    const key = line.slice(0, colon).replace(/\s+/g, ' ').trim()
    const value = line.slice(colon + 1).trim()
    // The net price is internal: it never reaches the panel.
    if (/נטו|net/i.test(key)) continue
    const field = FIELDS.find(([, re]) => re.test(key))
    if (!field || isPlaceholder(value)) continue
    const [name] = field
    if (deal[name] !== undefined) continue

    if (name === 'stars') {
      const digit = value.match(/\d+(?:[.,]\d)?/)
      const glyphs = (value.match(/[★⭐]/g) ?? []).length
      const n = digit ? Number(digit[0].replace(',', '.')) : glyphs
      if (n > 0) deal.stars = Math.min(5, n)
      deal.starsText = value
    } else {
      ;(deal as Record<string, unknown>)[name] = value
    }
  }

  deal.deliverables = DELIVERABLES.map(d => ({
    name: d.name,
    isDone: seen.get(d.name) ?? false,
  }))

  return deal
}

// ---------- the file ----------

// The board lives in the main checkout, so every agent chat reads the same
// one, whatever worktree the chat runs in.
async function boardPath($: EngineInterface) {
  const here = (await $.session.root()).replace(/\/+$/, '')
  try {
    const { exitCode, stdout } = await $.process.run(
      ['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'],
      { cwd: here, timeoutMs: 5000 },
    )
    const dir = stdout.trim()
    if (exitCode === 0 && dir.endsWith('/.git')) return `${dir.slice(0, -5)}/${FILE}`
  } catch {
    // not a git folder
  }

  return `${here}/${FILE}`
}

function clock(ms: number) {
  try {
    return new Date(ms).toLocaleTimeString('he-IL', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Jerusalem',
    })
  } catch {
    const d = new Date(ms)
    const p = (n: number) => String(n).padStart(2, '0')

    return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
  }
}

// ---------- the module ----------

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    const path = await boardPath($)
    let lastMtime = -1
    let busy = false

    const sync = async () => {
      if (busy) return
      busy = true
      try {
        if (!(await $.fs.exists(path))) {
          await $.fs.write(path, TEMPLATE, { ifVersion: 0 })
        }
        const { mtimeMs } = await $.fs.stat(path)
        if (mtimeMs === lastMtime) return
        const text = await $.fs.read(path)
        lastMtime = mtimeMs
        await update($, board, () => ({
          text: typeof text === 'string' ? text : '',
          path,
          mtimeMs,
          readAt: Date.now(),
        }))
      } catch (err) {
        const error = err instanceof Error ? err.message : String(err)
        await update($, board, prev => ({ ...prev, path, error }))
      } finally {
        busy = false
      }
    }

    await sync()
    $.clock.every(POLL_MS, () => void sync())

    await $.command.register({
      name: 'deal-panel',
      description: 'פותח את הפאנל NAOR ROYAL TOURS – הדיל הפעיל',
    })
    void $.ui.open({ id: PANE, title: TITLE })

    return result
  })

  on('command.run', { command: 'deal-panel' }, async $ => {
    const { isPlaced } = await $.ui.open({ id: PANE, title: TITLE })

    return {
      text: isPlaced
        ? 'הפאנל "הדיל הפעיל" פתוח ליד השיחה.'
        : 'המסך הזה לא מציג פאנלים צדדיים. נסו באפליקציית הדסקטופ או בטרמינל רחב.',
    }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const file = await read($, board)
    const deal = parseBoard(file.text)
    const done = deal.deliverables.filter(d => d.isDone).length
    const total = deal.deliverables.length
    const hasDeal = Boolean(deal.destination || deal.price || deal.hotel)

    const T = (p: {
      children: unknown
      color?: string
      size?: 'caption' | 'footnote' | 'body' | 'heading' | 'title'
      weight?: 'regular' | 'medium' | 'semibold' | 'bold'
      italic?: boolean
    }) => (
      <Text dir="rtl" color={p.color ?? C.ink} size={p.size} weight={p.weight} italic={p.italic}>
        {p.children as string}
      </Text>
    )

    const dash = (v?: string) => v ?? '—'
    const valueColor = (v?: string) => (v ? C.black : C.muted)

    const Caption = (label: string) => (
      <Box flexDirection="row-reverse" gap={1} alignItems="center">
        <Text color={C.caramel}>✦</Text>
        {T({ children: label, color: C.caramelDeep, size: 'caption', weight: 'semibold' })}
      </Box>
    )

    const Row = (label: string, value?: string) => (
      <Box flexDirection="row-reverse" justifyContent="space-between" gap={2}>
        {T({ children: label, color: C.muted, size: 'footnote' })}
        <Box flexShrink={1} alignItems="flex-start">
          {T({ children: dash(value), color: valueColor(value), weight: 'medium' })}
        </Box>
      </Box>
    )

    const Card = (children: unknown, key: string) => (
      <Box
        key={key}
        flexDirection="column"
        alignItems="stretch"
        gap={1}
        paddingX={2}
        paddingY={1}
        backgroundColor={C.white}
        borderStyle="round"
        borderColor={C.creamDeep}
      >
        {children as never}
      </Box>
    )

    const stars = deal.stars
      ? '★'.repeat(Math.round(deal.stars)) + '☆'.repeat(5 - Math.round(deal.stars))
      : undefined

    // The small form of a minimized pane on the desktop app.
    if (e.props.placement === 'widget') {
      return (
        <Box flexDirection="column" alignItems="flex-end" padding={1} backgroundColor={C.black}>
          {T({ children: deal.destination ?? 'אין דיל פעיל', color: C.cream, weight: 'semibold' })}
          {T({ children: deal.price ?? '—', color: C.caramel, size: 'heading', weight: 'bold' })}
          {T({ children: `תוצרים ${done}/${total}`, color: C.creamDeep, size: 'caption' })}
        </Box>
      )
    }

    const header = (
      <Box
        flexDirection="column"
        alignItems="center"
        paddingY={1}
        paddingX={2}
        backgroundColor={C.black}
      >
        <Text color={C.caramel} size="heading" weight="bold">
          NAOR ROYAL TOURS
        </Text>
        <Text color={C.creamDeep} size="caption">
          ━━━━━━  ✦  ━━━━━━
        </Text>
        {T({ children: 'הדיל הפעיל', color: C.cream, size: 'footnote', weight: 'medium' })}
      </Box>
    )

    const footer = (
      <Box flexDirection="column" alignItems="center" paddingTop={1}>
        {T({
          children: file.error
            ? `לא הצלחתי לקרוא את ${FILE}: ${file.error}`
            : file.readAt
              ? `מתעדכן לבד · עודכן ${clock(file.mtimeMs || file.readAt)}`
              : `קורא את ${FILE}…`,
          color: file.error ? '#A33A2B' : C.muted,
          size: 'caption',
        })}
      </Box>
    )

    if (!hasDeal) {
      return (
        <Box flexDirection="column" gap={1} padding={1} backgroundColor={C.cream}>
          {header}
          {Card(
            <Box flexDirection="column" alignItems="center" gap={1}>
              {T({ children: 'אין עדיין דיל פעיל', color: C.black, size: 'heading', weight: 'semibold' })}
              {T({
                children: `מלאו את הקובץ ${FILE} בתיקיית הפרויקט, והפאנל יתמלא לבד ברגע ששומרים.`,
                color: C.ink,
                size: 'footnote',
              })}
            </Box>,
            'empty',
          )}
          {footer}
        </Box>
      )
    }

    return (
      <Box flexDirection="column" gap={1} padding={1} backgroundColor={C.cream}>
        {header}

        {/* Destination */}
        <Box
          flexDirection="column"
          alignItems="flex-end"
          paddingX={2}
          paddingY={1}
          backgroundColor={C.white}
          borderStyle="round"
          borderColor={C.caramel}
        >
          {T({ children: 'היעד', color: C.caramelDeep, size: 'caption', weight: 'semibold' })}
          {T({ children: dash(deal.destination), color: C.black, size: 'title', weight: 'bold' })}
          {T({ children: deal.dates ? `🗓  ${deal.dates}` : 'תאריכים —', color: C.ink, weight: 'medium' })}
        </Box>

        {/* Hotel */}
        {Card(
          <>
            {Caption('המלון')}
            <Box flexDirection="column" alignItems="flex-end">
              {T({ children: dash(deal.hotel), color: valueColor(deal.hotel), size: 'heading', weight: 'semibold' })}
              <Box flexDirection="row-reverse" gap={1} alignItems="center">
                <Text color={C.caramel} size="body">
                  {stars ?? '☆☆☆☆☆'}
                </Text>
                {T({
                  children: deal.stars ? `${deal.stars} כוכבים` : 'דירוג —',
                  color: C.muted,
                  size: 'footnote',
                })}
              </Box>
            </Box>
          </>,
          'hotel',
        )}

        {/* Flights */}
        {Card(
          <>
            {Caption('טיסות')}
            {Row('חברת תעופה', deal.airline ? `✈  ${deal.airline}` : undefined)}
            {Row('הלוך', deal.outbound)}
            {Row('חזור', deal.inbound)}
          </>,
          'flights',
        )}

        {/* Price */}
        <Box
          flexDirection="column"
          alignItems="center"
          paddingX={2}
          paddingY={1}
          backgroundColor={C.black}
          borderStyle="round"
          borderColor={C.caramel}
        >
          {T({ children: 'מחיר ללקוח', color: C.creamDeep, size: 'caption', weight: 'semibold' })}
          {T({ children: dash(deal.price), color: C.caramel, size: 'title', weight: 'bold' })}
        </Box>

        {/* Free cancellation */}
        <Box
          flexDirection="row-reverse"
          justifyContent="space-between"
          paddingX={2}
          paddingY={1}
          backgroundColor={C.creamDeep}
          borderStyle="round"
          borderColor={C.creamDeep}
        >
          {T({ children: 'ביטול חינם עד', color: C.caramelDeep, size: 'footnote', weight: 'semibold' })}
          {T({ children: dash(deal.cancellation), color: valueColor(deal.cancellation), weight: 'semibold' })}
        </Box>

        {/* Deliverables */}
        {Card(
          <>
            <Box flexDirection="row-reverse" justifyContent="space-between">
              {Caption('תוצרים')}
              {T({
                children: `${done}/${total} מוכנים`,
                color: done === total ? C.green : C.caramelDeep,
                size: 'caption',
                weight: 'semibold',
              })}
            </Box>
            <Box flexDirection="column" gap={1}>
            {deal.deliverables.map(d => (
              <Box flexDirection="row-reverse" gap={1} alignItems="center">
                <Text color={d.isDone ? C.green : C.caramel} weight="bold">
                  {d.isDone ? '✅' : '🕓'}
                </Text>
                {T({
                  children: d.name,
                  color: d.isDone ? C.black : C.muted,
                  weight: d.isDone ? 'medium' : 'regular',
                })}
              </Box>
            ))}
            </Box>
          </>,
          'deliverables',
        )}

        {deal.status && (
          <Box flexDirection="column" alignItems="flex-end" paddingX={2}>
            {T({ children: `סטטוס: ${deal.status}`, color: C.ink, size: 'footnote', italic: true })}
          </Box>
        )}

        {footer}
      </Box>
    )
  })
}
