import { test } from 'node:test'
import assert from 'node:assert/strict'

import type { Rec } from './merge.ts'
import { searchRecords } from './search.ts'

const rec = (key: string, kind: string, data: Rec['data'], updatedAt = 1): Rec => ({
  key,
  kind,
  data,
  updatedAt,
  syncedAt: 1,
})

const records = () => [
  rec('log:2026-08-03:오늘', 'log', { text: '아침에 도서관에서 검색 기능을 구상했다.' }),
  rec('log:2026-08-02:어제', 'log', { text: '어제는 다른 이야기.' }),
  rec('log:2026-08-03:이벤트', 'log', { text: '저녁 산책' }),
  rec('energy:2026-08-03:인지', 'energy', { score: 7, reason: '검색 설계가 즐거웠다', scoredAt: 1 }),
  rec('pinned', 'pinned', { text: '# 잊지 않을 것\n검색은 인출이다.' }),
  rec('revision:2026-08-03', 'revision', { text: '검색이라는 옛 판' }),
]

test('빈 질의는 아무것도 돌려주지 않는다', () => {
  assert.deepEqual(searchRecords(records(), '   '), { total: 0, hits: [] })
})

test('로그·이벤트·에너지 이유·고정 노트를 찾는다', () => {
  const found = searchRecords(records(), '검색')
  assert.equal(found.total, 3)
  assert.deepEqual(
    found.hits.map((h) => h.where),
    ['잊지 않을 것', '에너지 · 인지', '오늘'],
  )
})

test('이벤트 본문도 찾는다', () => {
  const found = searchRecords(records(), '산책')
  assert.equal(found.total, 1)
  assert.equal(found.hits[0].where, '이벤트')
})

test('개정 이력과 점수·키 같은 메타데이터는 찾지 않는다', () => {
  assert.equal(searchRecords(records(), '옛 판').total, 0)
  assert.equal(searchRecords(records(), '2026-08-03').total, 0)
  assert.equal(searchRecords(records(), 'energy').total, 0)
})

test('영문 대소문자와 한글 NFC/NFD를 같이 맞춘다', () => {
  const local = [
    rec('log:2026-08-03:오늘', 'log', { text: 'Journal 검색' }),
    rec('log:2026-08-02:오늘', 'log', { text: '검색 자모' }),
  ]
  assert.equal(searchRecords(local, 'journal').total, 1)
  assert.equal(searchRecords(local, '검색').total, 2)
})

test('결과는 고정 노트 먼저, 날짜는 최신순이다', () => {
  const local = [
    rec('log:2026-08-01:오늘', 'log', { text: '같은 낱말' }),
    rec('log:2026-08-03:오늘', 'log', { text: '같은 낱말' }),
    rec('pinned', 'pinned', { text: '같은 낱말' }),
    rec('log:2026-08-02:오늘', 'log', { text: '같은 낱말' }),
  ]
  assert.deepEqual(
    searchRecords(local, '낱말').hits.map((h) => h.date),
    [null, '2026-08-03', '2026-08-02', '2026-08-01'],
  )
})

test('같은 날짜는 화면의 블록 순서로 늘어선다', () => {
  const local = [
    rec('log:2026-08-03:오늘', 'log', { text: '낱말' }),
    rec('log:2026-08-03:어제', 'log', { text: '낱말' }),
    rec('energy:2026-08-03:인지', 'energy', { score: 1, reason: '낱말' }),
    rec('log:2026-08-03:이벤트', 'log', { text: '낱말' }),
  ]
  assert.deepEqual(
    searchRecords(local, '낱말').hits.map((h) => h.where),
    ['이벤트', '에너지 · 인지', '어제', '오늘'],
  )
})

test('스니펫은 일치 앞뒤를 자르고 표시 조각을 나눈다', () => {
  const local = [rec('log:2026-08-03:오늘', 'log', { text: `앞${'가'.repeat(40)} needle ${'나'.repeat(60)}뒤` })]
  const hit = searchRecords(local, 'needle').hits[0]
  assert.equal(hit.match, 'needle')
  assert.ok(hit.before.startsWith('…'))
  assert.ok(hit.before.endsWith(' '))
  assert.ok(hit.after.startsWith(' '))
  assert.ok(hit.after.endsWith('…'))
})

test('한 레코드는 한 번만 나오고, 제한은 전체 개수를 숨기지 않는다', () => {
  const local = [rec('log:2026-08-03:오늘', 'log', { text: '같은 낱말, 또 같은 낱말' })]
  assert.equal(searchRecords(local, '낱말').total, 1)
  const many = Array.from({ length: 5 }, (_, i) =>
    rec(`log:2026-08-0${i + 1}:오늘`, 'log', { text: '같은 낱말' }),
  )
  const limited = searchRecords(many, '낱말', 2)
  assert.equal(limited.total, 5)
  assert.equal(limited.hits.length, 2)
})
