// `store.ts`(IndexedDB)의 메모리 대역. **테스트 전용이고 앱은 이걸 import 하지 않는다.**
//
// 실패를 **주문할 수 있어야** 한다 — 저장이 실패했을 때 글자를 잃던 경로가 실제로
// 있었고(`SC-6` 사본이 통째로 사라졌다), 그건 성공 경로만 돌려서는 영원히 안 보인다.
//
// `structuredClone`을 진짜로 부른다. IndexedDB의 `put`이 그것이라, `$state` 프록시를
// 그대로 넘기면 여기서도 `DataCloneError`가 난다 — 실제로 그 결함이 있었다.

import type { Rec } from './merge.ts'
import type { Conflict } from './store.ts'

export let records = new Map<string, Rec>()
export let conflicts: Conflict[] = []
export let meta: Record<string, unknown> = Object.create(null)

let failPut = false
let failRead = false
let failMetaRead = false
let failConflictRead = false
let readGate: Promise<void> | null = null
let readStarted: (() => void) | null = null
let writeGate: Promise<void> | null = null
let writeStarted: (() => void) | null = null

function hold(kind: 'read' | 'write') {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = () => resolve()
  })
  const started = new Promise<void>((resolve) => {
    if (kind === 'read') readStarted = () => resolve()
    else writeStarted = () => resolve()
  })
  if (kind === 'read') readGate = gate
  else writeGate = gate
  return {
    started,
    release: () => {
      if (kind === 'read') {
        readGate = null
        readStarted = null
      } else {
        writeGate = null
        writeStarted = null
      }
      release()
    },
  }
}

/** 다음 레코드 읽기를 멈춘다. 로드 중 입력 경합을 연다. */
export function holdReads() {
  return hold('read')
}

/** 다음 레코드 쓰기를 멈춘다. pull/push 저장 경합을 연다. */
export function holdWrites() {
  return hold('write')
}

async function passGate(
  gate: Promise<void> | null,
  started: (() => void) | null,
): Promise<void> {
  if (!gate) return
  started?.()
  await gate
}

/** 저장을 실패시킨다 (저장 공간 부족·프라이빗 모드). @param on */
export function failWrites(on: boolean): void {
  failPut = on
}

/**
 * **레코드 읽기만** 실패시킨다. 저장소가 통째로 죽은 경우는 이미 안전하다 — `open()`이
 * 거부를 캐시해서 `getMeta`도 같이 던지고 pull이 'offline'으로 빠진다. 위험한 건
 * **부분 실패**다(`records`는 못 읽는데 `meta`는 멀쩡한 경우). 그 창을 열려면 하나만
 * 실패시킬 수 있어야 한다.
 *
 * @param on
 */
export function failReads(on: boolean): void {
  failRead = on
}

/** Fail only the meta store to distinguish it from a network error. @param on */
export function failMetaReads(on: boolean): void {
  failMetaRead = on
}

/** 충돌 사본 읽기만 실패시킨다. @param on */
export function failConflictReads(on: boolean): void {
  failConflictRead = on
}

export function reset(): void {
  records = new Map()
  conflicts = []
  meta = Object.create(null)
  failPut = false
  failRead = false
  failMetaRead = false
  failConflictRead = false
  readGate = null
  readStarted = null
  writeGate = null
  writeStarted = null
}

export async function allRecords(): Promise<Rec[]> {
  await passGate(readGate, readStarted)
  if (failRead) throw new Error('records 스토어를 열지 못했습니다')
  return [...records.values()]
}

/** @param recs */
export async function putRecords(recs: Rec[]): Promise<void> {
  await passGate(writeGate, writeStarted)
  if (failPut) throw new Error('quota exceeded')
  for (const rec of recs) records.set(rec.key, structuredClone(rec))
}

/** @param recs @returns 실제로 저장한 레코드 */
export async function putRecordsIfNewer(recs: Rec[]): Promise<Rec[]> {
  await passGate(writeGate, writeStarted)
  if (failPut) throw new Error('quota exceeded')
  const stored: Rec[] = []
  for (const rec of recs) {
    const current = records.get(rec.key)
    if (!current || current.updatedAt <= rec.updatedAt) {
      records.set(rec.key, structuredClone(rec))
      stored.push(rec)
    }
  }
  return stored
}

/** @param rec */
export function putRecord(rec: Rec): Promise<void> {
  if (failPut) return Promise.reject(new Error('quota exceeded'))
  records.set(rec.key, structuredClone(rec))
  return Promise.resolve()
}

/** @param key */
export async function dropRecord(key: string): Promise<void> {
  records.delete(key)
}

export async function allConflicts(): Promise<Conflict[]> {
  if (failConflictRead) throw new Error('conflicts 스토어를 열지 못했습니다')
  return conflicts.map((c, i) => ({ ...c, id: i + 1 }))
}

/** @param list */
export async function addConflicts(list: Omit<Conflict, 'id'>[]): Promise<void> {
  const existing = new Set(conflicts.map((c) => JSON.stringify([c.target, c.text, c.at])))
  for (const c of list) {
    const key = JSON.stringify([c.target, c.text, c.at])
    if (existing.has(key)) continue
    conflicts.push(structuredClone(c) as Conflict)
    existing.add(key)
  }
}

/** @param id */
export async function dropConflict(id: number): Promise<void> {
  conflicts.splice(id - 1, 1)
}

/** @param key */
export async function getMeta(key: string): Promise<unknown> {
  if (failMetaRead) throw new Error('meta 스토어를 열지 못했습니다')
  return meta[key] ?? null
}

/** @param key @param value */
export async function setMeta(key: string, value: unknown): Promise<void> {
  meta[key] = value
}

export function requestPersistence(): Promise<boolean> {
  return Promise.resolve(true)
}
