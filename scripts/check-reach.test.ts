// 도달 래칫의 판정 규칙. **래칫이 자기 자신은 면제하지 않는다** — 실제로 이 검사기를
// 처음 붙였을 때 가장 먼저 문 것이 자기 자신이었고, 기준선에 넣는 대신 여기를 만들었다.

import { test } from 'node:test'
import assert from 'node:assert/strict'

import { compare, isProduction } from './check-reach.ts'

test('프로덕션으로 세는 것과 안 세는 것', () => {
  for (const f of [
    'src/lib/merge.ts',
    'src/App.svelte',
    'worker/index.ts',
    'scripts/gen-sw.ts',
    'scripts/check-reach.ts',
  ]) {
    assert.equal(isProduction(f), true, f)
  }
  // 테스트·하네스는 제 자신을 세지 않는다. 세면 래칫이 공짜로 초록이 된다.
  for (const f of ['src/lib/merge.test.ts', 'src/lib/state.harness.ts', 'src/lib/state.harness.store.ts']) {
    assert.equal(isProduction(f), false, f)
  }
  // 설정 파일과 리포 밖 경로도 아니다.
  for (const f of ['src/lib/legacy.js', 'worker/legacy.mjs']) {
    assert.equal(isProduction(f), true, 'JS가 다시 들어와도 래칫에서 빠지지 않는다')
  }
  for (const f of ['vite.config.ts', 'eslint.config.ts', 'docs/spec.md', 'index.html']) {
    assert.equal(isProduction(f), false, f)
  }
})

test('도달 못 한 파일이 늘면 잡는다', () => {
  const { grew, shrank } = compare(['a.ts', 'b.ts'], ['a.ts'])
  assert.deepEqual(grew, ['b.ts'])
  assert.deepEqual(shrank, [])
})

test('도달했는데 기준선을 안 조이면 잡는다 — 한 방향으로만 움직인다', () => {
  const { grew, shrank } = compare(['a.ts'], ['a.ts', 'b.ts'])
  assert.deepEqual(grew, [])
  assert.deepEqual(shrank, ['b.ts'])
})

test('그대로면 통과한다', () => {
  const { grew, shrank } = compare(['a.ts', 'b.ts'], ['b.ts', 'a.ts'])
  assert.deepEqual(grew, [])
  assert.deepEqual(shrank, [])
})

test('기준선이 비어 있으면 도달 못 한 파일 전부가 신규다', () => {
  assert.deepEqual(compare(['a.ts'], []).grew, ['a.ts'])
  assert.deepEqual(compare([], ['a.ts']).shrank, ['a.ts'])
})
