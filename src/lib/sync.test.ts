// 네트워크 경계의 최소 계약. 실제 fetch를 부르지 않고 요청 모양과 응답 분류만 본다.

import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'

import type { Rec } from './merge.ts'
import { pull, push } from './sync.ts'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    ...init,
    headers: { 'content-type': 'application/json', ...(init.headers ?? {}) },
  })
}

test('pull은 since를 쿼리에 싣고 JSON을 돌려준다', async () => {
  let called = ''
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    called = String(input)
    return json({ records: [], now: 123 })
  }) as typeof fetch

  assert.deepEqual(await pull(42), { records: [], now: 123 })
  assert.equal(called, '/api/pull?since=42')
})

test('push는 syncedAt을 서버로 보내지 않는다', async () => {
  let body: any = null
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    body = JSON.parse(String(init?.body))
    return json({ verdicts: [], now: 1 })
  }) as typeof fetch

  const rec: Rec = {
    key: 'log:2026-08-03:오늘',
    kind: 'log',
    data: { text: '지어낸 문장' },
    updatedAt: 2,
    syncedAt: 1,
  }
  await push([rec])

  assert.deepEqual(body, {
    records: [{ key: rec.key, kind: rec.kind, data: rec.data, updatedAt: rec.updatedAt }],
  })
})

function loginResponses(): Response[] {
  const cases: Response[] = []
  const redirected = new Response('', { status: 200 })
  Object.defineProperty(redirected, 'redirected', { value: true })
  cases.push(redirected)
  cases.push(new Response('{}', { status: 401 }))
  cases.push(new Response('{}', { status: 403 }))
  cases.push(
    new Response('<html>login</html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    }),
  )
  return cases
}

test('pull은 redirect·401·403·비-JSON을 재로그인으로 분류한다', async () => {
  for (const response of loginResponses()) {
    globalThis.fetch = (async () => response) as typeof fetch
    const out = await pull(7)
    assert.equal(out.relogin, true)
    assert.deepEqual(out.records, [])
  }
})

test('push도 재로그인을 분류한다', async () => {
  const rec: Rec = {
    key: 'log:2026-08-03:오늘',
    kind: 'log',
    data: { text: '지어낸 문장' },
    updatedAt: 2,
    syncedAt: 1,
  }
  for (const response of loginResponses()) {
    globalThis.fetch = (async () => response) as typeof fetch
    const out = await push([rec])
    assert.equal(out.relogin, true)
    assert.deepEqual(out.verdicts, [])
  }
})
