// 로컬 IndexedDB. **여기가 작업 정본이고 D1은 동기화 대상이다** (불변식 1).
// 네트워크 없이 앱이 완전히 동작해야 하므로 모든 읽기·쓰기가 여기서 끝난다.
//
// 레코드는 `merge.ts`의 봉투 하나로 통일했다 — `{key, kind, data, updatedAt, syncedAt}`.
// 스토어를 종류별로 쪼개면 동기화가 종류마다 갈라지는데, 병합 규칙은 하나뿐이다.

import type { ConflictCopy, Rec } from './merge.ts'

export type Conflict = ConflictCopy & { id?: number }

const DB_NAME = 'journal'
const DB_VERSION = 1

let opening: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (opening) return opening
  const attempt = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('records')) db.createObjectStore('records', { keyPath: 'key' })
      if (!db.objectStoreNames.contains('conflicts'))
        db.createObjectStore('conflicts', { keyPath: 'id', autoIncrement: true })
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'k' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  // A transient open failure must not become a permanent session failure. Keep
  // successful connections cached, but let the next access start a fresh attempt.
  opening = attempt.catch((err) => {
    opening = null
    throw err
  })
  return opening
}

/**
 * @template T
 * @param req
 */
function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

/**
 * Wait for the transaction, rather than just its individual requests.
 *
 * An explicit abort does not have to produce a request error, so rejecting on
 * both error paths prevents a failed write from leaving its caller pending.
 * @param tx
 */
function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'))
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'))
  })
}

/**
 * @param name
 * @param mode
 */
async function store(name: string, mode: IDBTransactionMode): Promise<IDBObjectStore> {
  const db = await open()
  return db.transaction(name, mode).objectStore(name)
}

export async function allRecords(): Promise<Rec[]> {
  return done((await store('records', 'readonly')).getAll() as IDBRequest<Rec[]>)
}

/**
 * @param records
 */
export async function putRecords(records: Rec[]): Promise<void> {
  if (!records.length) return
  const db = await open()
  const tx = db.transaction('records', 'readwrite')
  for (const rec of records) tx.objectStore('records').put(rec)
  await transactionDone(tx)
}

/**
 * 응답이 늦게 도착한 동기화 판본이 그 사이의 로컬 입력을 덮지 않게 쓴다.
 * 같은 readwrite 트랜잭션 안에서 현재 updatedAt을 읽고 비교하므로, 두 탭의 쓰기
 * 순서가 어떻게 겹쳐도 더 새로 저장된 글자가 이긴다.
 *
 * @param records
 * @returns 실제로 저장한 레코드
 */
export async function putRecordsIfNewer(records: Rec[]): Promise<Rec[]> {
  if (!records.length) return []
  const db = await open()
  const tx = db.transaction('records', 'readwrite')
  const os = tx.objectStore('records')
  const stored: Rec[] = []
  for (const rec of records) {
    const req = os.get(rec.key)
    req.onsuccess = () => {
      if (!req.result || req.result.updatedAt <= rec.updatedAt) {
        os.put(rec)
        stored.push(rec)
      }
    }
  }
  await transactionDone(tx)
  return stored
}

/** @param record */
export function putRecord(record: Rec): Promise<void> {
  return putRecords([record])
}

/** @param key */
export async function dropRecord(key: string): Promise<void> {
  await done((await store('records', 'readwrite')).delete(key))
}

/** @param conflict @returns */
function conflictKey(conflict: Conflict): string {
  return JSON.stringify([conflict.target, conflict.text, conflict.at])
}

export async function allConflicts(): Promise<Conflict[]> {
  return done((await store('conflicts', 'readonly')).getAll() as IDBRequest<Conflict[]>)
}

/** @param conflicts */
export async function addConflicts(conflicts: Conflict[]): Promise<void> {
  if (!conflicts.length) return
  const db = await open()
  const tx = db.transaction('conflicts', 'readwrite')
  const os = tx.objectStore('conflicts')
  const existing = new Set<string>()
  const req = os.getAll() as IDBRequest<Conflict[]>
  req.onsuccess = () => {
    for (const c of req.result) existing.add(conflictKey(c))
    for (const c of conflicts) {
      const key = conflictKey(c)
      if (existing.has(key)) continue
      os.add(c)
      existing.add(key)
    }
  }
  await transactionDone(tx)
}

/** @param id */
export async function dropConflict(id: number): Promise<void> {
  await done((await store('conflicts', 'readwrite')).delete(id))
}

/**
 * @param k
 * @returns
 */
export async function getMeta<T = unknown>(k: string): Promise<T | undefined> {
  const row = await done(
    (await store('meta', 'readonly')).get(k) as IDBRequest<{ k: string; v: T } | undefined>,
  )
  return row?.v
}

/**
 * @param k
 * @param v
 */
export async function setMeta(k: string, v: unknown): Promise<void> {
  await done((await store('meta', 'readwrite')).put({ k, v }))
}

/**
 * 브라우저가 저장소를 evict하지 않게 요청한다 (`D17`). 홈 화면에 추가한 PWA면 대개
 * 승인된다. **거절돼도 앱은 그대로 동작한다** — push를 안 누르면 잃을 수 있다는
 * 사실이 바뀌지 않을 뿐이다.
 *
 * @returns
 */
export async function requestPersistence(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  if (await navigator.storage.persisted?.()) return true
  return navigator.storage.persist()
}
