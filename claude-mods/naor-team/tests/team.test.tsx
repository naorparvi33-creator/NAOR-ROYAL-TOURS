import { expect, test } from 'claude-code/testing'

import {
  buildBoard,
  clientTextProblem,
  DEAL_MODE,
  isAllDone,
  isApproval,
  kindOfId,
  markDone,
  minusOneDay,
  netOf,
  newDealId,
  normalizeRole,
  noticesOnApprove,
  noticesOnDone,
  QUOTE_MODE,
  readBoard,
  roleFromIntro,
  roleFromWord,
  withoutNet,
} from '../hooks/team'

const DEAL = {
  destination: 'לרנקה, קפריסין',
  dates: '13.1–17.1.2027 · 4 לילות',
  hotel: 'Sun Hall Hotel',
  stars: '4',
  airline: 'ישראייר',
  outbound: "יום ד' 13.1 · 07:30",
  inbound: "יום א' 17.1 · 10:00",
  client_price: '2,490 ₪ לאדם',
  net_price: '1,990 ₪',
  free_cancellation_real_date: '6.1.2027',
}

test('three roles, understood in Hebrew; old roles map to today', () => {
  expect(roleFromWord('תוכן')).toBe('content')
  expect(roleFromWord('הצעות')).toBe('quotes')
  expect(roleFromWord('סוכן מכירות')).toBe('quotes')
  expect(roleFromWord('סרטונים')).toBe(null)
  expect(roleFromIntro('אתה סוכן הדילים של העסק')).toBe('deals')
  expect(roleFromIntro('אתה סוכן ההצעות')).toBe('quotes')
  expect(roleFromIntro('אתה סוכן תוכן לרשת')).toBe('content')
  expect(roleFromIntro('מה שלומך')).toBe(null)
  expect(normalizeRole('sales')).toBe('quotes')
  expect(normalizeRole('video')).toBe(null)
})

test('approval is the single word "אישור", and the mode words', () => {
  expect(isApproval('אישור')).toBe(true)
  expect(isApproval('אישור!')).toBe(true)
  expect(isApproval('מאשר')).toBe(true)
  expect(isApproval('מאשר את ההצעה')).toBe(true)
  expect(isApproval('מאשר את הדיל')).toBe(true)
  expect(isApproval('צריך אישור מהלקוח קודם')).toBe(false)
  expect(isApproval('תמצא לי דיל לרודוס')).toBe(false)
  expect(QUOTE_MODE.test('זה הצעה ללקוח')).toBe(true)
  expect(DEAL_MODE.test('זה דיל לרשת')).toBe(true)
})

test('free cancellation is written one day earlier, across months', () => {
  expect(minusOneDay('16.12.2026').text).toBe('15.12.2026')
  expect(minusOneDay('1.1.2027').text).toBe('31.12.2026')
  expect(minusOneDay('1.3').text).toBe('28.2')
  expect(minusOneDay('בקרוב').isShifted).toBe(false)
})

test('a deal board has the content deliverables only, net kept internal', () => {
  const text = buildBoard(DEAL, 'D-20261204-1200', 'מאושר', 'deal')
  const board = readBoard(text, 'deal')
  expect(board.dealId).toBe('D-20261204-1200')
  expect(board.fields['ביטול חינם עד']).toBe('5.1.2027')
  expect(netOf(board)).toBe('1,990 ₪')
  expect(withoutNet(text).includes('1,990')).toBe(false)
  expect(text.includes('הצעת מחיר')).toBe(false)
  expect(text.includes('סרטון ריל')).toBe(true)
})

test('a quote board carries the client and only the quote', () => {
  const text = buildBoard({ ...DEAL, client_name: 'משפחת כהן', travelers: '2+2' }, 'Q-1', 'מאושר', 'quote')
  const board = readBoard(text, 'quote')
  expect(board.dealId).toBe('Q-1')
  expect(board.fields['לקוח']).toBe('משפחת כהן')
  expect(text.includes('וואטסאפ')).toBe(false)
  expect(isAllDone(readBoard(markDone(text, 'pdf', n => `${n}/1`), 'quote'))).toBe(true)
  expect(kindOfId(newDealId(0, 'quote'))).toBe('quote')
  expect(kindOfId(newDealId(0, 'deal'))).toBe('deal')
})

test('marking content done ticks its line and the status', () => {
  let text = buildBoard(DEAL, 'D-1', 'מאושר', 'deal')
  text = markDone(text, 'whatsapp', n => `${n}/4`)
  text = markDone(text, 'reel', n => `${n}/4`)
  const board = readBoard(text, 'deal')
  expect(board.done.whatsapp).toBe(true)
  expect(board.done.reel).toBe(true)
  expect(board.done.tiktok).toBe(false)
  expect(board.fields['סטטוס']).toBe('2/4')
  expect(isAllDone(board)).toBe(false)
})

test('client texts: never the net price, brand always NAOR ROYAL TOURS, in Hebrew', () => {
  const net = '1,990 ₪'
  expect(clientTextProblem('חבילה ללרנקה רק 1,990 ₪! NAOR ROYAL TOURS', net)).toMatch(/נטו/)
  expect(clientTextProblem('חבילה ללרנקה רק 1990 ש"ח', net)).toMatch(/נטו/)
  expect(clientTextProblem('חבילה ללרנקה עם נאור רויאל טורס', net)).toMatch(/באנגלית/)
  expect(clientTextProblem('חבילה ללרנקה עם Naor Royal Tours', net)).toMatch(/NAOR ROYAL TOURS/)
  expect(clientTextProblem('חבילה ללרנקה עם NAOR ROYAL TOURS #NAORROYALTOURS #naorroyaltours', net)).toBe(null)
  expect(clientTextProblem('Amazing deal to Larnaca with NAOR ROYAL TOURS', net)).toMatch(/בעברית/)
  expect(clientTextProblem('חבילה ללרנקה ב-2,490 ₪ לאדם עם NAOR ROYAL TOURS ✈️ ישראייר', net)).toBe(null)
  expect(clientTextProblem('חבילה ב-11,990 ₪ עם NAOR ROYAL TOURS', net)).toBe(null)
})

test('who is told what: a deal goes to content, a quote to quotes', () => {
  expect(noticesOnApprove('deal', 'לרנקה').map(n => [n.to, n.kind])).toEqual([['content', 'start']])
  expect(noticesOnApprove('quote', 'כהן · לרנקה').map(n => [n.to, n.kind])).toEqual([['quotes', 'start']])
  expect(noticesOnDone('whatsapp', 'לרנקה', '/w.md', false)).toEqual([])
  expect(noticesOnDone('reel', 'לרנקה', '/r.mp4', true).map(n => n.to)).toEqual(['deals'])
  expect(noticesOnDone('pdf', 'לרנקה', '/q.pdf', true).map(n => n.to)).toEqual(['deals'])
})

const PANE = {
  plugin: 'naor-agents-team',
  component: 'Pane',
  requestId: 'naor-team',
  props: {
    title: 'NAOR ROYAL TOURS – הצוות',
    isFocused: false,
    bodyColumns: 52,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 80 },
    view: {},
  },
} as const

test('the pane shows the deal, the quote and every agent, on every surface', async ($, on) => {
  const deal = markDone(buildBoard(DEAL, 'D-1', 'מאושר', 'deal'), 'whatsapp', n => `${n}/4`)
  const quote = buildBoard({ ...DEAL, client_name: 'משפחת כהן' }, 'Q-1', 'מאושר', 'quote')
  const now = Date.now()
  on('state.get', (_, e) => {
    if (e.key === 'role') return { value: { value: { shape: 'role-2', value: 'content' }, version: 1 } }
    return {
      value: {
        value: {
          shape: 'team-2',
          value: {
            boards: { deal, quote },
            agents: {
              content: { role: 'content', sessionId: 's1', status: 'busy', updatedAt: now },
              deals: { role: 'deals', sessionId: 's2', status: 'waiting', updatedAt: now },
            },
            queued: { quotes: 1 },
            log: [{ id: '1', from: 'deals', to: 'content', kind: 'start', text: '📣 יש דיל חדש, תתחיל! לרנקה', at: now }],
            quoteMode: false,
            readAt: now,
            dir: '/p',
          },
        },
        version: 1,
      },
    }
  })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /^לרנקה/ }))?.text).toBe('לרנקה, קפריסין')
    expect((await ui.find({ type: 'Text', text: /^משפחת כהן/ }))?.text).toBe('משפחת כהן · לרנקה, קפריסין')
    expect((await ui.find({ type: 'Text', text: /סוכן ההצעות/ }))?.text).toContain('סוכן ההצעות')
    expect(await ui.find({ type: 'Text', text: /סוכן הסרטונים/ })).toBe(undefined)
    expect((await ui.find({ type: 'Text', text: /ממתין לך/ }))?.text).toBe('🟡 ממתין לך')
    expect((await ui.find({ type: 'Text', text: /הודעות ממתינות/ }))?.text).toContain('1 הודעות ממתינות')
    expect((await ui.find({ type: 'Text', text: /1\/4 מוכנים/ }))?.text).toContain('1/4')
    expect(await ui.find({ type: 'Text', text: /1,990/ })).toBe(undefined)
    await ui.unmount()
  }
})
