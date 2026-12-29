// 저널 본문 검색. **현재 레코드의 사용자 텍스트만 본다.**
//
// 개정 이력(`revision`)은 자동 밀봉본이라 옛 판이 중복해서 나온다. 충돌 사본은
// 별도 저장소이고 이미 블록 아래 배지로 인출된다. 둘 다 검색 결과에 섞지 않는다.
// 점수·날짜·키 같은 메타데이터도 검색하지 않는다 — 찾는 것은 사용자가 쓴 글자다.

import type { Rec } from './merge.ts'

export type SearchHit = {
  key: string
  date: string | null
  where: string
  before: string
  match: string
  after: string
}

export type SearchResult = {
  total: number
  hits: SearchHit[]
}

const ENERGY_KEY = /^energy:(\d{4}-\d{2}-\d{2}):(.+)$/
const LOG_KEY = /^log:(\d{4}-\d{2}-\d{2}):(.+)$/

const BEFORE = 24
const AFTER = 48

/** 비교용 정규화. 저장소는 건드리지 않는다. */
function fold(value: string): string {
  return value.normalize('NFC').toLowerCase()
}

function targetOf(rec: Rec): { date: string | null; where: string; text: string } | null {
  if (rec.kind === 'pinned') {
    return { date: null, where: '잊지 않을 것', text: rec.data.text ?? '' }
  }
  if (rec.kind === 'energy') {
    const m = ENERGY_KEY.exec(rec.key)
    if (!m) return null
    return { date: m[1], where: `에너지 · ${m[2]}`, text: rec.data.reason ?? '' }
  }
  if (rec.kind === 'log') {
    const m = LOG_KEY.exec(rec.key)
    if (!m) return null
    return { date: m[1], where: m[2], text: rec.data.text ?? '' }
  }
  return null
}

function snippet(text: string, index: number, length: number) {
  const start = Math.max(0, index - BEFORE)
  const end = Math.min(text.length, index + length + AFTER)
  return {
    before: (start > 0 ? '…' : '') + text.slice(start, index),
    match: text.slice(index, index + length),
    after: text.slice(index + length, end) + (end < text.length ? '…' : ''),
  }
}

/** 같은 날 안에서는 화면의 블록 순서를 따른다. */
function blockOrder(where: string): number {
  if (where === '이벤트') return 0
  if (where.startsWith('에너지')) return 1
  if (where === '어제') return 2
  if (where === '오늘') return 3
  return 4
}

/**
 * 현재 레코드에서 질의를 찾는다. 결과는 고정 노트 먼저, 그다음 최신 날짜순이다.
 * 한 레코드에서는 첫 일치만 보여준다.
 */
export function searchRecords(records: Rec[], query: string, limit = 100): SearchResult {
  const needle = fold(query.trim())
  if (!needle) return { total: 0, hits: [] }

  const hits: SearchHit[] = []
  for (const rec of records) {
    const target = targetOf(rec)
    if (!target || !target.text) continue
    // 비교와 스니펫이 같은 문자열을 보게 한다. NFC는 화면에서도 같은 글자다.
    const text = target.text.normalize('NFC')
    const index = fold(text).indexOf(needle)
    if (index < 0) continue
    hits.push({
      key: rec.key,
      date: target.date,
      where: target.where,
      ...snippet(text, index, needle.length),
    })
  }

  hits.sort((a, b) => {
    if (a.date === null && b.date !== null) return -1
    if (a.date !== null && b.date === null) return 1
    if (a.date !== b.date) return (a.date ?? '') < (b.date ?? '') ? 1 : -1
    return blockOrder(a.where) - blockOrder(b.where) || a.where.localeCompare(b.where, 'ko')
  })

  return { total: hits.length, hits: hits.slice(0, Math.max(0, limit)) }
}
