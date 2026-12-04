import { expect, test } from 'claude-code/testing'

import { parseBoard, TEMPLATE } from '../hooks/register'

const SAMPLE = `# NAOR ROYAL TOURS – הדיל הפעיל

## פרטי הדיל
- **יעד:** לרנקה, קפריסין
- תאריכים: 12.4–16.4.2027 (אפריל)
- מלון: Radisson Blu Larnaca
- כוכבים: 4
- חברת תעופה: ישראייר
- טיסת הלוך: יום ב' 12.4 · 07:30 → 08:35
- טיסת חזור: יום ו' 16.4 · 10:00 → 11:05
- מחיר ללקוח: 2,490 ₪ לאדם
- מחיר נטו: 1,990 ₪
- ביטול חינם עד: 1.4.2027

## תוצרים
- [x] הודעת וואטסאפ
- [x] כיתוב לאינסטגרם
- [ ] כיתוב לטיקטוק
- [ ] סרטון ריל
- [x] הצעת מחיר PDF
`

const PANE = {
  plugin: 'naor-deal-panel',
  component: 'Pane',
  requestId: 'naor-active-deal',
  props: {
    title: 'NAOR ROYAL TOURS – הדיל הפעיל',
    isFocused: false,
    bodyColumns: 48,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 60 },
    view: {},
  },
} as const

test('the board is read, and the net price is never kept', () => {
  const deal = parseBoard(SAMPLE)
  expect(deal.destination).toBe('לרנקה, קפריסין')
  expect(deal.stars).toBe(4)
  expect(deal.airline).toBe('ישראייר')
  expect(deal.price).toBe('2,490 ₪ לאדם')
  expect(deal.cancellation).toBe('1.4.2027')
  expect(JSON.stringify(deal).includes('1,990')).toBe(false)
  expect(deal.deliverables.filter(d => d.isDone).map(d => d.name)).toEqual([
    'הודעת וואטסאפ',
    'כיתוב לאינסטגרם',
    'הצעת מחיר PDF',
  ])
})

test('the empty template has no deal and nothing done', () => {
  const deal = parseBoard(TEMPLATE)
  expect(deal.destination).toBe(undefined)
  expect(deal.price).toBe(undefined)
  expect(deal.deliverables.every(d => !d.isDone)).toBe(true)
})

test('the pane draws the deal on every surface, without the net price', async ($, on) => {
  on('state.get', () => ({
    value: {
      value: {
        shape: 'board-1',
        value: { text: SAMPLE, path: '/p/deal-board.md', mtimeMs: 1, readAt: 1 },
      },
      version: 1,
    },
  }))

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /לרנקה/ }))?.text).toBe('לרנקה, קפריסין')
    expect((await ui.find({ type: 'Text', text: /2,490/ }))?.text).toBe('2,490 ₪ לאדם')
    expect((await ui.find({ type: 'Text', text: /3\/5/ }))?.text).toBe('3/5 מוכנים')
    expect(await ui.find({ type: 'Text', text: /1,990/ })).toBe(undefined)
    await ui.unmount()
  }
})

test('with no deal yet the pane says so', async ($, on) => {
  on('state.get', () => ({
    value: {
      value: {
        shape: 'board-1',
        value: { text: TEMPLATE, path: '/p/deal-board.md', mtimeMs: 1, readAt: 1 },
      },
      version: 1,
    },
  }))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /אין עדיין/ }))?.text).toBe('אין עדיין דיל פעיל')
  await ui.unmount()
})
