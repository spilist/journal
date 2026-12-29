import assert from 'node:assert/strict'
import test from 'node:test'
import { createD1 } from './d1.harness.ts'

test('D1 대역은 자리표시자와 bind 수를 맞춘다', async () => {
  const db = createD1()
  const { results } = await db.prepare('SELECT ? AS v').bind(7).all()
  assert.deepEqual(results, [{ v: 7 }])

  await assert.rejects(
    db.prepare('SELECT ? AS v').bind().all(),
    /bind 0개, 자리표시자 1개/,
  )
})
