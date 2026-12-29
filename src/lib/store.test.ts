import { test } from 'node:test'
import assert from 'node:assert/strict'

type Store = typeof import('./store.ts')

/** @param result @param error */
function request(result: unknown, error?: unknown): any {
  const req: any = {
    result,
    error: error ?? null,
    onerror: null,
    onupgradeneeded: null,
    onsuccess: null,
  }
  queueMicrotask(() => {
    if (error) req.onerror?.()
    else {
      req.onupgradeneeded?.()
      req.onsuccess?.()
    }
  })
  return req
}

function database() {
  const records = new Map<string, any>()
  const conflicts: any[] = []
  const stores: Record<string, any> = {
    records: {
      getAll: () => request([...records.values()]),
      get: (key: string) => request(records.get(key)),
    },
    conflicts: {
      getAll: () => request([...conflicts]),
    },
    meta: {},
  }

  let outcome: 'complete' | 'error' | 'abort' = 'complete'
  const db = {
    objectStoreNames: { contains: () => false },
    createObjectStore: (name: string) => stores[name],
    transaction(name: string) {
      const pending: (() => void)[] = []
      const tx: any = {
        error: null,
        oncomplete: null,
        onerror: null,
        onabort: null,
        objectStore: () => ({
          getAll: stores[name].getAll,
          get: stores[name].get,
          put(value: any) {
            pending.push(() => stores[name].putValue(value))
            return request(undefined)
          },
          add(value: any) {
            pending.push(() => stores[name].addValue(value))
            return request(undefined)
          },
        }),
      }
      setTimeout(() => {
        if (outcome === 'error') {
          tx.error = new Error('transaction failed')
          tx.onerror?.()
        } else if (outcome === 'abort') {
          tx.error = new Error('transaction aborted')
          tx.onabort?.()
        } else {
          pending.forEach((commit) => commit())
          tx.oncomplete?.()
        }
      }, 0)
      return tx
    },
  }

  stores.records.putValue = (value: any) => records.set(value.key, value)
  stores.conflicts.addValue = (value: any) => conflicts.push(value)

  return {
    db,
    setOutcome(next: 'complete' | 'error' | 'abort') {
      outcome = next
    },
  }
}

let testCase = 0

/**
 * Give every test a fresh store module and fake database. The query suffix
 * avoids sharing the module-level successful-open cache between test cases.
 * @param callback
 */
async function withStore(
  callback: (fake: ReturnType<typeof database>, store: Store) => any,
): Promise<any> {
  const previous = globalThis.indexedDB
  const fake = database()
  globalThis.indexedDB = { open: () => request(fake.db) } as any
  try {
    const store = await import(`./store.ts?store-test=${++testCase}`)
    return await callback(fake, store)
  } finally {
    globalThis.indexedDB = previous
  }
}

test('IndexedDB open failure can recover on the next access', async () => {
  const previous = globalThis.indexedDB
  const fake = database()
  let attempts = 0
  const temporaryFailure = new Error('temporary IndexedDB failure')
  globalThis.indexedDB = {
    open() {
      attempts += 1
      return attempts === 1 ? request(null, temporaryFailure) : request(fake.db)
    },
  } as any
  const store = await import(`./store.ts?store-test=${++testCase}`)

  try {
    await assert.rejects(store.allRecords(), temporaryFailure)
    assert.deepEqual(await store.allRecords(), [])
    assert.equal(attempts, 2)
  } finally {
    globalThis.indexedDB = previous
  }
})

test('IndexedDB transaction completion resolves after records are written', async () => {
  await withStore(async (_fake, store) => {
    const record = {
      key: 'log:2026-08-05:오늘',
      kind: 'log',
      data: { text: '지어낸 transaction 성공' },
      updatedAt: 1,
      syncedAt: 0,
    }
    await store.putRecords([record])
    assert.deepEqual(await store.allRecords(), [record])
  })
})

test('putRecordsIfNewer returns only records accepted by the transaction', async () => {
  await withStore(async (_fake, store) => {
    const current = {
      key: 'log:2026-08-05:오늘',
      kind: 'log',
      data: { text: '지어낸 현재 글' },
      updatedAt: 10,
      syncedAt: 10,
    }
    const older = { ...current, data: { text: '지어낸 오래된 글' }, updatedAt: 9 }
    const newer = { ...current, data: { text: '지어낸 새 글' }, updatedAt: 11 }
    await store.putRecords([current])
    assert.deepEqual(await store.putRecordsIfNewer([older, newer]), [newer])
    assert.deepEqual(await store.allRecords(), [newer], '오래된 판은 덮지 않고 새 판만 남긴다')
  })
})

test('addConflicts keeps one copy for duplicate conflict input', async () => {
  await withStore(async (_fake, store) => {
    const conflict = { target: 'log:2026-08-05:오늘', text: '지어낸 충돌 사본', at: 12 }
    await store.addConflicts([conflict, conflict])
    await store.addConflicts([conflict])
    assert.deepEqual(await store.allConflicts(), [conflict], '이미 저장된 사본도 다시 넣지 않는다')
  })
})

test('IndexedDB transaction errors reject and roll back the write', async () => {
  await withStore(async (fake, store) => {
    fake.setOutcome('error')
    await assert.rejects(
      store.putRecords([
        {
          key: 'log:2026-08-05:실패',
          kind: 'log',
          data: { text: '지어낸 transaction error' },
          updatedAt: 2,
          syncedAt: 0,
        },
      ]),
      /transaction failed/,
    )
    fake.setOutcome('complete')
    assert.deepEqual(await store.allRecords(), [])
  })
})

test('IndexedDB transaction aborts reject instead of leaving the write pending', async () => {
  await withStore(async (fake, store) => {
    fake.setOutcome('abort')
    await assert.rejects(
      Promise.race([
        store.putRecords([
          {
            key: 'log:2026-08-05:어제',
            kind: 'log',
            data: { text: '지어낸 transaction abort' },
            updatedAt: 3,
            syncedAt: 0,
          },
        ]),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timed out')), 50)),
      ]),
      /transaction aborted/,
    )
    fake.setOutcome('complete')
    assert.deepEqual(await store.allRecords(), [])
  })
})
