// D1의 SQLite 대역. **테스트 전용이고 워커는 이걸 import 하지 않는다.**
//
// 예전 대역은 워커가 내는 문장을 정규식으로 흉내냈다. 그래서 SQL 오타·잘못된 컬럼도
// 통과할 수 있었다. 여기서는 Node의 진짜 SQLite에 `worker/schema.sql`을 올리고,
// D1이 쓰는 prepare/bind/first/all/batch만 얇게 맞춘다.
//
// **쿼리 수를 센다.** D1은 Worker 호출 하나당 쿼리 1000개(유료)·50개(무료)가 상한이고,
// 그걸 넘겨 첫 사용이 깨진 적이 있다.

import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

/** @typedef {{ sql: string, args: unknown[] }} Stmt */
/** @typedef {'energy' | 'log' | 'pinned' | 'revision'} Table */

/**
 * @returns {D1Database & {
 *   _rows: Record<Table, Record<string, unknown>[]>,
 *   _queries: () => number,
 *   _resetQueries: () => void,
 *   _exec: (sql: string, args?: unknown[]) => void,
 *   _beforeBatch?: () => void,
 * }}
 */
export function createD1() {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
  let queries = 0

  /** @param {Stmt} stmt */
  function execute(stmt) {
    queries += 1
    const placeholders = (stmt.sql.match(/\?/g) ?? []).length
    if (placeholders !== stmt.args.length) {
      throw new Error(`bind ${stmt.args.length}개, 자리표시자 ${placeholders}개`)
    }
    const native = sqlite.prepare(stmt.sql)
    if (/^\s*(SELECT|WITH|PRAGMA)\b/i.test(stmt.sql)) {
      const results = native.all(...stmt.args).map((row) => ({ ...row }))
      return { results, meta: { changes: 0 } }
    }
    const info = native.run(...stmt.args)
    return { results: [], meta: { changes: Number(info.changes) } }
  }

  /** @param {string} sql @param {unknown[]} [args] */
  function statement(sql, args = []) {
    // D1은 prepare 시점에 문장을 검증한다. 여기서도 미리 준비해 오타를 통과시키지
    // 않는다.
    sqlite.prepare(sql)
    return {
      _stmt: { sql, args },
      /** @param {...unknown} bound */
      bind(...bound) {
        return statement(sql, bound)
      },
      async first() {
        return execute({ sql, args }).results[0]
      },
      async all() {
        return execute({ sql, args })
      },
      async run() {
        return execute({ sql, args })
      },
    }
  }

  /** @param {Table} table */
  function rows(table) {
    return sqlite
      .prepare(`SELECT * FROM ${table}`)
      .all()
      .map((row) => ({ ...row }))
  }

  const db = {
    /** @param {string} sql */
    prepare(sql) {
      return statement(sql)
    },
    /** @param {{_stmt: Stmt}[]} stmts */
    async batch(stmts) {
      db._beforeBatch?.()
      sqlite.exec('BEGIN')
      try {
        const out = stmts.map((s) => execute(s._stmt))
        sqlite.exec('COMMIT')
        return out
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
    get _rows() {
      return {
        energy: rows('energy'),
        log: rows('log'),
        pinned: rows('pinned'),
        revision: rows('revision'),
      }
    },
    _queries: () => queries,
    _resetQueries: () => {
      queries = 0
    },
    /** 테스트가 경합을 만드는 통로. D1 호출이 아니라 대역 내부 상태만 바꾼다. */
    _exec(sql, args = []) {
      sqlite.prepare(sql).run(...args)
    },
    /** @type {(() => void) | undefined} */
    _beforeBatch: undefined,
  }
  return /** @type {any} */ (db)
}