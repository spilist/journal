// `sync.ts`(네트워크)의 메모리 대역. **테스트 전용이고 앱은 이걸 import 하지 않는다.**
//
// **서버 판정은 흉내내지 않고 진짜 `pushVerdict`를 쓴다.** 워커도 같은 함수를 쓰므로,
// 여기서 다른 규칙을 쓰면 테스트가 지키는 게 실제 프로토콜이 아니게 된다.
//
// 왕복 지연을 주문할 수 있다 — 「올리기」가 도는 동안 사용자가 계속 타이핑하는 창이
// 실제 결함 둘의 조건이었다.

import { pushVerdict } from './merge.ts'
import type { Rec } from './merge.ts'
import type { PullResponse, PushResponse, PushVerdict } from './sync.ts'

/** 서버(D1) 대역. */
export let server = new Map<string, Rec>()
/** 요청마다 보낸 키 목록. 청킹이 실제로 쪼개는지 여기서 본다. */
export let calls: string[][] = []
/** pull 호출 수. 자동 pull 간격을 여기서 본다. */
export let pullCalls = 0

let relogin = false
let expireAfter = -1
let pullGate: Promise<void> | null = null
let pullStarted: (() => void) | null = null
let pushGate: Promise<void> | null = null
let pushStarted: (() => void) | null = null

/** 다음 pull이 서버에 닿기 직전에 멈춘다. 그 사이 입력을 넣을 수 있다. */
export function holdPull() {
  let release!: () => void
  pullGate = new Promise((resolve) => {
    release = () => resolve()
  })
  const started = new Promise<void>((resolve) => {
    pullStarted = () => resolve()
  })
  return {
    started,
    release: () => {
      pullGate = null
      pullStarted = null
      release()
    },
  }
}

/** 다음 push가 서버에 쓰기 직전에 멈춘다. 그 사이 편집을 넣을 수 있다. */
export function holdPush() {
  let release!: () => void
  pushGate = new Promise((resolve) => {
    release = () => resolve()
  })
  const started = new Promise<void>((resolve) => {
    pushStarted = () => resolve()
  })
  return {
    started,
    release: () => {
      pushGate = null
      pushStarted = null
      release()
    },
  }
}

/** Access 세션 만료를 흉내낸다. @param on */
export function expireSession(on: boolean): void {
  relogin = on
}

/**
 * N번째 요청부터 세션이 끊긴 것으로 만든다 (1부터 셈). 청킹의 부분 성공을 보려면
 * **묶음 하나만** 실패시킬 수 있어야 한다.
 *
 * @param n
 */
export function expireFromCall(n: number): void {
  expireAfter = n
}

export function reset(): void {
  server = new Map()
  calls = []
  pullCalls = 0
  relogin = false
  expireAfter = -1
  pullGate = null
  pullStarted = null
  pushGate = null
  pushStarted = null
}

/**
 * 워커의 `applyPush`와 같은 순서로 판정한다 — 이긴 경우에도 덮은 값을 실어 보낸다.
 *
 * @param recs
 */
export async function push(recs: Rec[]): Promise<PushResponse> {
  calls.push(recs.map((r) => r.key))
  if (pushGate) {
    pushStarted?.()
    await pushGate
  }
  if (relogin || (expireAfter > 0 && calls.length >= expireAfter)) {
    return { verdicts: [], now: Date.now(), relogin: true }
  }
  const verdicts: PushVerdict[] = []
  for (const rec of recs) {
    const prev = server.get(rec.key)
    if (pushVerdict(prev, rec).applied) {
      // 서버가 쓴 시각을 찍는다. pull의 `since`는 이 축으로만 걸러야 한다.
      server.set(rec.key, { ...structuredClone(rec), syncedAt: rec.updatedAt })
      verdicts.push(prev ? { key: rec.key, applied: true, server: prev } : { key: rec.key, applied: true })
    } else {
      verdicts.push({ key: rec.key, applied: false, server: prev })
    }
  }
  return { verdicts, now: Date.now() }
}

export async function pull(since = 0): Promise<PullResponse> {
  pullCalls += 1
  if (pullGate) {
    pullStarted?.()
    await pullGate
  }
  if (relogin) return { records: [], now: Date.now(), relogin: true }
  const now = Date.now()
  const records = [...server.values()].filter((rec) => (rec.syncedAt || rec.updatedAt) > since)
  return { records, now }
}
