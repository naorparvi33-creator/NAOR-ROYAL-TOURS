import { expect, test } from 'claude-code/testing'

import {
  buildBoard,
  clientTextProblem,
  markDone,
  minusOneDay,
  netOf,
  noticesOnApprove,
  noticesOnDone,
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

test('roles are understood in Hebrew', () => {
  expect(roleFromWord('תוכן')).toBe('content')
  expect(roleFromWord('סוכן מכירות')).toBe('sales')
  expect(roleFromWord('סרטונים')).toBe('video')
  expect(roleFromIntro('אתה סוכן הדילים של העסק')).toBe('deals')
  expect(roleFromIntro('מה שלומך')).toBe(null)
})

test('free cancellation is written one day earlier, across months', () => {
  expect(minusOneDay('16.12.2026').text).toBe('15.12.2026')
  expect(minusOneDay('1.1.2027').text).toBe('31.12.2026')
  expect(minusOneDay('1.3').text).toBe('28.2')
  expect(minusOneDay('בקרוב').isShifted).toBe(false)
})

test('an approved deal makes a board the deal panel reads, net kept internal', () => {
  const text = buildBoard(DEAL, 'D-20261204-1200', 'מאושר')
  const board = readBoard(text)
  expect(board.dealId).toBe('D-20261204-1200')
  expect(board.fields['ביטול חינם עד']).toBe('5.1.2027')
  expect(netOf(board)).toBe('1,990 ₪')
  expect(withoutNet(text).includes('1,990')).toBe(false)
  expect(Object.values(board.done).some(Boolean)).toBe(false)
})

test('marking a deliverable done ticks its line and the status', () => {
  let text = buildBoard(DEAL, 'D-1', 'מאושר')
  text = markDone(text, 'whatsapp', n => `${n}/5`)
  text = markDone(text, 'reel', n => `${n}/5`)
  const board = readBoard(text)
  expect(board.done.whatsapp).toBe(true)
  expect(board.done.reel).toBe(true)
  expect(board.done.pdf).toBe(false)
  expect(board.fields['סטטוס']).toBe('2/5')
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
  // A price that only contains the net's digits inside a bigger number passes.
  expect(clientTextProblem('חבילה ב-11,990 ₪ עם NAOR ROYAL TOURS', net)).toBe(null)
})

test('who is told what', () => {
  expect(noticesOnApprove('לרנקה').map(n => [n.to, n.kind])).toEqual([
    ['content', 'start'],
    ['video', 'start'],
  ])
  expect(noticesOnApprove('לרנקה')[0]!.text.startsWith('📣 יש דיל חדש, תתחילו!')).toBe(true)
  expect(noticesOnDone('whatsapp', 'לרנקה', '/w.md', false).map(n => [n.to, n.kind])).toEqual([['sales', 'start']])
  expect(noticesOnDone('instagram', 'לרנקה', '/i.md', false).map(n => n.to)).toEqual(['video'])
  expect(noticesOnDone('reel', 'לרנקה', '/r.mp4', false).map(n => n.to)).toEqual(['sales', 'content'])
  expect(noticesOnDone('pdf', 'לרנקה', '/q.pdf', true).map(n => n.to)).toEqual(['deals', 'deals'])
})

const PANE = {
  plugin: 'naor-team',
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

test('the pane shows the deal and every agent, on every surface', async ($, on) => {
  const board = markDone(buildBoard(DEAL, 'D-1', 'מאושר'), 'whatsapp', n => `${n}/5`)
  const now = Date.now()
  on('state.get', (_, e) => {
    if (e.key === 'role') return { value: { value: { shape: 'role-1', value: 'content' }, version: 1 } }
    return {
      value: {
        value: {
          shape: 'team-1',
          value: {
            board,
            agents: {
              content: { role: 'content', sessionId: 's1', status: 'busy', updatedAt: now },
              video: { role: 'video', sessionId: 's2', status: 'waiting', updatedAt: now },
            },
            queued: { sales: 1 },
            log: [{ id: '1', from: 'deals', to: 'content', kind: 'start', text: '📣 יש דיל חדש, תתחילו! לרנקה', at: now }],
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
    expect((await ui.find({ type: 'Text', text: /סוכן הסרטונים/ }))?.text).toContain('סוכן הסרטונים')
    expect((await ui.find({ type: 'Text', text: /ממתין לך/ }))?.text).toBe('🟡 ממתין לך')
    expect((await ui.find({ type: 'Text', text: /הודעות ממתינות/ }))?.text).toContain('1 הודעות ממתינות')
    expect((await ui.find({ type: 'Text', text: /לא מחובר/ }))?.text).toBe('⚫ לא מחובר')
    expect((await ui.find({ type: 'Text', text: /1\/5 תוצרים/ }))?.text).toContain('1/5')
    expect(await ui.find({ type: 'Text', text: /1,990/ })).toBe(undefined)
    await ui.unmount()
  }
})
