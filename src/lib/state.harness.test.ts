// 하네스 캐시가 클론·컴파일러·런타임·변환 로직을 섞지 않는지 고정한다.
// 실제 두 클론 게이트는 이 테스트보다 넓은 확인이지만, 키 규칙은 여기서 바로 판정된다.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { version as ESBUILD_VERSION } from 'esbuild'

import {
  harnessCacheIdentity,
  harnessCacheKey,
  harnessCachePath,
  loadJournal,
} from './state.harness.ts'

const SOURCE = 'export class Journal {}'

test('같은 소스·환경은 같은 캐시 키를 쓴다', () => {
  const id = harnessCacheIdentity()
  assert.equal(harnessCacheKey(SOURCE, id), harnessCacheKey(SOURCE, id))
})

test('캐시 정체성이 바뀌면 키가 바뀐다', () => {
  const id = harnessCacheIdentity()
  const changes = [
    { ...id, checkout: '' },
    { ...id, checkout: '/tmp/journal-b' },
    { ...id, svelteVersion: '' },
    { ...id, svelteVersion: '0.0.0' },
    { ...id, runtime: '' },
    { ...id, runtime: 'file:///tmp/journal-b/runtime.js' },
    { ...id, harnessSource: '' },
    { ...id, harnessSource: `${id.harnessSource}\n// changed` },
    { ...id, esbuildVersion: '' },
    { ...id, esbuildVersion: '0.0.0' },
  ]
  for (const changed of changes) {
    assert.notEqual(harnessCacheKey(SOURCE, id), harnessCacheKey(SOURCE, changed))
  }
  assert.notEqual(harnessCacheKey(SOURCE, id), harnessCacheKey(`${SOURCE}\n// changed`, id))
})

test('실제 환경 정체성이 비어 있지 않다', () => {
  const id = harnessCacheIdentity()
  assert.ok(id.checkout)
  assert.equal(id.checkout, fileURLToPath(new URL('.', import.meta.url)))
  assert.match(id.svelteVersion, /^\d+\./)
  assert.equal(id.runtime, import.meta.resolve('svelte/internal/client'))
  assert.equal(
    id.harnessSource,
    readFileSync(new URL('./state.harness.ts', import.meta.url), 'utf8'),
  )
  assert.equal(id.esbuildVersion, ESBUILD_VERSION)
})

test('캐시 경로가 실제 환경 정체성을 반영한다', () => {
  const id = harnessCacheIdentity()
  assert.equal(
    harnessCachePath(SOURCE),
    join(tmpdir(), 'journal-state-harness', `${harnessCacheKey(SOURCE, id)}.mjs`),
  )
})

test('loadJournal이 실제 클론의 캐시 경로에 산출물을 만든다', async () => {
  const source = readFileSync(new URL('./state.svelte.ts', import.meta.url), 'utf8')
  const out = harnessCachePath(source)
  const { Journal } = await loadJournal()

  assert.equal(typeof Journal, 'function')
  assert.ok(existsSync(out), 'loadJournal이 harnessCachePath와 같은 자리에 써야 한다')

  const code = readFileSync(out, 'utf8')
  const checkout = fileURLToPath(new URL('.', import.meta.url))
  const storeUrl = pathToFileURL(join(checkout, 'state.harness.store.ts')).href
  assert.ok(code.includes(storeUrl), '산출물이 이 클론의 하네스 대역을 가리켜야 한다')
})
