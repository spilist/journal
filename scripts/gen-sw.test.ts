// 생성된 서비스워커를 **실제로 실행해** 확인한다.
//
// 문자열 검사로는 부족하다는 걸 겪었다: 2026-08-03에 「부분 설치면 옛 캐시를 남긴다」와
// 「조회는 이번 캐시로만 한다」를 같이 넣었는데, 둘이 서로를 상쇄해 **남긴 옛 캐시가
// 어디서도 안 쓰였다.** 두 문자열은 다 있었고 주석도 옳았다. 실행해야 보인다.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { assetList, serviceWorkerSource, versionFor } from './gen-sw.ts'

const ASSETS = ['/index.html', '/assets/app-abc123.js', '/icon.svg']

/** 최소한의 CacheStorage 대역. 생성 순서를 지킨다 — 브라우저가 그 순서로 훑는다. */
function fakeCaches() {
  const store = new Map<string, Map<string, string>>()
  const url = (req: any): string => {
    if (typeof req === 'string') return req
    const parsed = new URL(req.url)
    return parsed.pathname + parsed.search
  }
  return {
    _store: store,
    async open(name: string) {
      if (!store.has(name)) store.set(name, new Map())
      const c = store.get(name) as Map<string, string>
      return {
        async add(path: string) {
          if (this._fail?.(path)) throw new TypeError('failed to fetch')
          c.set(path, `${name}:${path}`)
        },
        async put(req: any, response: any) {
          c.set(url(req), response)
        },
        _fail: undefined as ((p: string) => boolean) | undefined,
      }
    },
    async keys(): Promise<string[]> {
      return [...store.keys()]
    },
    async delete(name: string): Promise<boolean> {
      return store.delete(name)
    },
    async match(
      req: any,
      opts: { cacheName?: string; ignoreSearch?: boolean } = {},
    ): Promise<any> {
      const path = url(req)
      const matches = (key: string) =>
        opts.ignoreSearch ? key.split('?')[0] === path.split('?')[0] : key === path
      if (opts.cacheName) {
        const cache = store.get(opts.cacheName)
        if (!cache) return undefined
        for (const [key, value] of cache) if (matches(key)) return value
        return undefined
      }
      for (const cache of store.values()) {
        for (const [key, value] of cache) if (matches(key)) return value
      }
      return undefined
    },
  }
}

/**
 * 워커 소스를 돌리고 리스너를 잡아 돌려준다.
 *
 * @param env
 */
function runWorker(env: {
  caches: any
  fetch: (req: any) => Promise<any>
  failAdd?: (p: string) => boolean
}) {
  const on: Record<string, (e: any) => void> = {}
  const self = {
    addEventListener: (type: string, fn: (e: any) => void) => {
      on[type] = fn
    },
    skipWaiting: async () => {
      self.skipWaitingCalls += 1
    },
    skipWaitingCalls: 0,
    clients: {
      claim: async () => {
        self.claimCalls += 1
      },
    },
    claimCalls: 0,
  }
  const open = env.caches.open.bind(env.caches)
  env.caches.open = async (name: string) => {
    const c = await open(name)
    c._fail = env.failAdd
    return c
  }
  const src = serviceWorkerSource('v-test', ASSETS)
  // 워커 전역을 인자로 주입한다. `location`은 오리진 판정에만 쓰인다.
  new Function('self', 'caches', 'fetch', 'location', 'Response', 'URL', src)(
    self,
    env.caches,
    env.fetch,
    { origin: 'https://journal.stdy.blog' },
    { error: () => 'RESPONSE_ERROR' },
    URL,
  )
  return {
    async install(hold?: (p: Promise<any>) => void) {
      let waited: Promise<any> | undefined
      on.install({ waitUntil: (p: Promise<any>) => (waited = p) })
      await waited
      hold?.(waited as Promise<any>)
    },
    async activate() {
      let waited: Promise<any> | undefined
      on.activate({ waitUntil: (p: Promise<any>) => (waited = p) })
      await waited
    },
    async fetchEvent(path: string, mode = 'no-cors', method = 'GET'): Promise<any> {
      let responded: any
      const waits: Promise<any>[] = []
      const url = path.startsWith('http') ? path : `https://journal.stdy.blog${path}`
      const req = { url, method, mode }
      on.fetch({
        request: req,
        respondWith: (r: any) => (responded = r),
        waitUntil: (p: Promise<any>) => waits.push(p),
      })
      const response = responded === undefined ? undefined : await responded
      await Promise.all(waits)
      return response
    },
    get skipWaitingCalls() {
      return self.skipWaitingCalls
    },
    get claimCalls() {
      return self.claimCalls
    },
  }
}

const netFail = async (): Promise<never> => {
  throw new TypeError('offline')
}

test('설치가 온전하면 옛 캐시를 지운다', async () => {
  const caches = fakeCaches()
  caches._store.set('v-old', new Map([['/index.html', 'v-old:/index.html']]))
  const sw = runWorker({ caches, fetch: netFail })
  await sw.install()
  await sw.activate()
  assert.deepEqual(await caches.keys(), ['v-test'])
})

test('설치가 부분이면 옛 캐시를 남긴다 — 지우면 오프라인에서 백지다 (불변식 1)', async () => {
  const caches = fakeCaches()
  caches._store.set('v-old', new Map([['/index.html', 'v-old:/index.html']]))
  const sw = runWorker({ caches, fetch: netFail, failAdd: (p) => p === '/index.html' })
  await sw.install()
  await sw.activate()
  assert.ok((await caches.keys()).includes('v-old'), '옛 캐시가 남아야 한다')
  assert.equal(sw.skipWaitingCalls, 0, '부분 설치본은 즉시 활성화하면 안 된다')
  assert.equal(sw.claimCalls, 0, '부분 설치본은 기존 클라이언트를 차지하면 안 된다')
})

test('남긴 옛 캐시가 실제로 쓰인다 — 남기기만 하고 안 보면 상쇄된다', async () => {
  // 이게 2026-08-03에 실제로 났던 실패다. 두 조치가 다 있었는데 서로를 지웠다.
  const caches = fakeCaches()
  caches._store.set('v-old', new Map([['/index.html', 'v-old:/index.html']]))
  const sw = runWorker({ caches, fetch: netFail, failAdd: (p) => p === '/index.html' })
  await sw.install()
  await sw.activate()
  const shell = await sw.fetchEvent('/', 'navigate')
  assert.equal(shell, 'v-old:/index.html', '오프라인에서 옛 셸이라도 열려야 한다')
})

test('이번 캐시가 옛 캐시를 이긴다 — 예전 화면에 갇히지 않는다', async () => {
  const caches = fakeCaches()
  caches._store.set('v-old', new Map([['/index.html', 'v-old:/index.html']]))
  const sw = runWorker({ caches, fetch: netFail })
  await sw.install()
  // activate 전에도(= claim 직후 첫 요청) 이번 캐시가 이겨야 한다.
  const shell = await sw.fetchEvent('/', 'navigate')
  assert.equal(shell, 'v-test:/index.html')
})

test('옛 캐시 fallback을 이번 캐시에 승격하지 않는다 — 새 배포를 막지 않는다', async () => {
  const caches = fakeCaches()
  caches._store.set('v-old', new Map([['/assets/app-abc123.js', 'v-old:/assets/app-abc123.js']]))
  const sw = runWorker({ caches, fetch: netFail, failAdd: (p) => p === '/assets/app-abc123.js' })
  await sw.install()

  assert.equal(await sw.fetchEvent('/assets/app-abc123.js'), 'v-old:/assets/app-abc123.js')
  assert.equal(await caches.match('/assets/app-abc123.js', { cacheName: 'v-test' }), undefined)
})

test('SPA fallback HTML을 존재하지 않는 자산 경로에 캐시하지 않는다', async () => {
  const caches = fakeCaches()
  const spaFallback = async () => ({
    ok: true,
    body: '지어낸 앱 셸 HTML',
    clone() {
      return { ok: true, body: this.body, clone: this.clone }
    },
  })
  const sw = runWorker({ caches, fetch: spaFallback })
  await sw.install()

  const response = (await sw.fetchEvent('/assets/missing.js'))
  assert.equal(response.body, '지어낸 앱 셸 HTML')
  assert.equal(
    await caches.match('/assets/missing.js', { cacheName: 'v-test' }),
    undefined,
    'SPA fallback은 자산 캐시를 오염시키면 안 된다',
  )
})

test('캐시가 비어도 undefined 를 돌려주지 않는다 — respondWith(undefined)는 TypeError다', async () => {
  const caches = fakeCaches()
  const sw = runWorker({ caches, fetch: netFail })
  assert.equal(await sw.fetchEvent('/', 'navigate'), 'RESPONSE_ERROR')
  assert.equal(await sw.fetchEvent('/assets/app-abc123.js'), 'RESPONSE_ERROR')
})

test('온라인에서 되찾은 자산을 이번 캐시에 보관한다 — 부분 설치 뒤 오프라인 복구', async () => {
  const caches = fakeCaches()
  const online = async () => ({
    ok: true,
    body: '온라인에서 받은 지어낸 자산',
    clone() {
      return { ok: true, body: this.body, clone: this.clone }
    },
  })
  const sw = runWorker({ caches, fetch: online, failAdd: (p) => p === '/assets/app-abc123.js' })
  await sw.install()

  const first = (await sw.fetchEvent('/assets/app-abc123.js'))
  assert.equal(first.body, '온라인에서 받은 지어낸 자산')
  assert.equal(
    (await caches.match('/assets/app-abc123.js', { cacheName: 'v-test' }))?.body,
    '온라인에서 받은 지어낸 자산',
  )

  const offline = async () => {
    throw new TypeError('offline')
  }
  const offlineWorker = runWorker({ caches, fetch: offline })
  assert.equal(
    (await offlineWorker.fetchEvent('/assets/app-abc123.js'))?.body,
    '온라인에서 받은 지어낸 자산',
  )
})

test('온라인에서 되찾은 navigation 셸을 이번 캐시에 보관한다', async () => {
  const caches = fakeCaches()
  const online = async () => ({
    ok: true,
    body: '온라인에서 받은 지어낸 셸',
    clone() {
      return { ok: true, body: this.body, clone: this.clone }
    },
  })
  const sw = runWorker({ caches, fetch: online, failAdd: (p) => p === '/index.html' })
  await sw.install()

  assert.equal(((await sw.fetchEvent('/', 'navigate'))).body, '온라인에서 받은 지어낸 셸')
  assert.equal(
    (await caches.match('/index.html', { cacheName: 'v-test' }))?.body,
    '온라인에서 받은 지어낸 셸',
  )

  const offlineWorker = runWorker({ caches, fetch: netFail })
  assert.equal(((await offlineWorker.fetchEvent('/', 'navigate'))).body, '온라인에서 받은 지어낸 셸')
})

test('Access 로그인 redirect 응답은 앱 셸로 캐시하지 않는다', async () => {
  const caches = fakeCaches()
  caches._store.set('v-old', new Map([['/index.html', 'v-old:/index.html']]))
  const login = async () => ({
    ok: true,
    redirected: true,
    body: '지어낸 로그인 HTML',
    clone() {
      return { ok: true, redirected: true, body: this.body, clone: this.clone }
    },
  })
  const sw = runWorker({ caches, fetch: login, failAdd: (p) => p === '/index.html' })
  await sw.install()

  assert.equal(((await sw.fetchEvent('/', 'navigate'))).body, '지어낸 로그인 HTML')
  assert.equal(await caches.match('/index.html', { cacheName: 'v-test' }), undefined)

  const offlineWorker = runWorker({ caches, fetch: netFail })
  assert.equal(await offlineWorker.fetchEvent('/', 'navigate'), 'v-old:/index.html')
})

test('`/api/*`와 다른 출처·비-GET은 워커가 손대지 않는다', async () => {
  const caches = fakeCaches()
  const sw = runWorker({ caches, fetch: netFail })
  await sw.install()
  assert.equal(await sw.fetchEvent('/api/pull'), undefined, 'API는 캐시하지 않는다')
  assert.equal(
    await sw.fetchEvent('https://evil.example/index.html', 'navigate'),
    undefined,
    '다른 출처로 새지 않는다',
  )
  assert.equal(
    await sw.fetchEvent('/index.html', 'no-cors', 'POST'),
    undefined,
    '읽기 이외의 요청은 건드리지 않는다',
  )
})

test('자산 조회는 ignoreSearch로 쿼리가 붙은 요청을 캐시에 맞춘다', async () => {
  const caches = fakeCaches()
  const network = async () => ({
    ok: true,
    body: 'network',
    clone() {
      return { ...this }
    },
  })
  const sw = runWorker({ caches, fetch: network })
  await sw.install()

  assert.equal(await sw.fetchEvent('/icon.svg?v=1'), 'v-test:/icon.svg')
})

test('오프라인 fallback도 ignoreSearch로 옛 캐시를 찾는다', async () => {
  const caches = fakeCaches()
  const sw = runWorker({
    caches,
    fetch: netFail,
    failAdd: (path) => path === '/icon.svg',
  })
  await sw.install()
  caches._store.set('v-old', new Map([['/icon.svg', 'old-icon']]))

  const offline = runWorker({ caches, fetch: netFail })
  assert.equal(await offline.fetchEvent('/icon.svg?v=1'), 'old-icon')
})

test('자산 목록은 sw.js를 빼고 절대 경로로 만든다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sw-assets-'))
  try {
    mkdirSync(join(dir, 'assets'))
    writeFileSync(join(dir, 'index.html'), 'shell')
    writeFileSync(join(dir, 'assets', 'app.js'), 'app')
    writeFileSync(join(dir, 'sw.js'), 'old')
    assert.deepEqual(assetList(dir), ['/assets/app.js', '/index.html'])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('버전은 파일 이름이 아니라 내용 해시다', () => {
  const encode = (text: string) => new TextEncoder().encode(text)
  const base = [{ asset: '/index.html', contents: encode('one') }]
  assert.equal(
    versionFor(base),
    versionFor([{ asset: '/index.html', contents: encode('one') }]),
  )
  assert.notEqual(
    versionFor(base),
    versionFor([{ asset: '/index.html', contents: encode('two') }]),
    '이름이 같아도 내용이 바뀌면 버전이 움직인다',
  )
})
