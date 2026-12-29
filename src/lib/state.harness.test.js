// 하네스 캐시가 클론·컴파일러·런타임·변환 로직을 섞지 않는지 고정한다.
// 실제 두 클론 게이트는 이 테스트보다 넓은 확인이지만, 키 규칙은 여기서 바로 판정된다.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import {
  harnessCacheIdentity,
  harnessCacheKey,
  harnessCachePath,
  loadJournal,
} from './state.harness.js'

const SOURCE = 'export class Journal {}'
const CHECKOUT = '/tmp/journal-a'
const SVELTE = '5.56.8'
const RUNTIME = 'file:///tmp/journal-a/node_modules/svelte/src/internal/client/index.js'
const HARNESS = 'export function loadJournal() {}'

test('같은 소스·환경은 같은 캐시 키를 쓴다', () => {
  assert.equal(
    harnessCacheKey(SOURCE, CHECKOUT, SVELTE, RUNTIME, HARNESS),
    harnessCacheKey(SOURCE, CHECKOUT, SVELTE, RUNTIME, HARNESS),
  )
})

test('소스가 바뀌면 캐시를 다시 만든다', () => {
  assert.notEqual(
    harnessCacheKey(SOURCE, CHECKOUT, SVELTE, RUNTIME, HARNESS),
    harnessCacheKey(`${SOURCE}\n// changed`, CHECKOUT, SVELTE, RUNTIME, HARNESS),
  )
})

test('다른 클론의 컴파일 산출물을 재사용하지 않는다', () => {
  assert.notEqual(
    harnessCacheKey(SOURCE, CHECKOUT, SVELTE, RUNTIME, HARNESS),
    harnessCacheKey(SOURCE, '/tmp/journal-b', SVELTE, RUNTIME, HARNESS),
  )
})

test('컴파일러가 바뀌면 캐시를 다시 만든다', () => {
  assert.notEqual(
    harnessCacheKey(SOURCE, CHECKOUT, SVELTE, RUNTIME, HARNESS),
    harnessCacheKey(SOURCE, CHECKOUT, '5.63.0', RUNTIME, HARNESS),
  )
})

test('런타임 설치 경로가 바뀌면 캐시를 다시 만든다', () => {
  assert.notEqual(
    harnessCacheKey(SOURCE, CHECKOUT, SVELTE, RUNTIME, HARNESS),
    harnessCacheKey(SOURCE, CHECKOUT, SVELTE, 'file:///tmp/journal-b/runtime.js', HARNESS),
  )
})

test('하네스 변환 로직이 바뀌면 캐시를 다시 만든다', () => {
  assert.notEqual(
    harnessCacheKey(SOURCE, CHECKOUT, SVELTE, RUNTIME, HARNESS),
    harnessCacheKey(SOURCE, CHECKOUT, SVELTE, RUNTIME, `${HARNESS}\n// changed`),
  )
})

test('실제 캐시 경로가 클론·컴파일러·런타임·하네스 정체성을 반영한다', () => {
  const id = harnessCacheIdentity()
  assert.equal(id.checkout, fileURLToPath(new URL('.', import.meta.url)))
  assert.match(id.svelteVersion, /^\d+\./)
  assert.equal(id.runtime, import.meta.resolve('svelte/internal/client'))
  assert.equal(
    id.harnessSource,
    readFileSync(new URL('./state.harness.js', import.meta.url), 'utf8'),
  )

  const expected = join(
    tmpdir(),
    'journal-state-harness',
    `${harnessCacheKey(SOURCE, id.checkout, id.svelteVersion, id.runtime, id.harnessSource)}.mjs`,
  )
  assert.equal(harnessCachePath(SOURCE), expected)
})

test('loadJournal이 실제 클론의 캐시 경로에 산출물을 만든다', async () => {
  const source = readFileSync(new URL('./state.svelte.js', import.meta.url), 'utf8')
  const out = harnessCachePath(source)
  const { Journal } = await loadJournal()

  assert.equal(typeof Journal, 'function')
  assert.ok(existsSync(out), 'loadJournal이 harnessCachePath와 같은 자리에 써야 한다')

  const code = readFileSync(out, 'utf8')
  const checkout = fileURLToPath(new URL('.', import.meta.url))
  const storeUrl = pathToFileURL(join(checkout, 'state.harness.store.js')).href
  assert.ok(code.includes(storeUrl), '산출물이 이 클론의 하네스 대역을 가리켜야 한다')
})
