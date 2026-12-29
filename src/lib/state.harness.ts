// `state.svelte.ts`를 Node에서 돌리기 위한 하네스. **테스트 전용이다.**
//
// **왜 필요한가.** 이 앱에서 가장 큰 파일(`state.svelte.ts`)에 오랫동안 테스트가
// 0개였고, 2026-08-03 하루에 자초한 결함 넷 중 셋이 정확히 거기서 났다. 이유는
// "테스트가 불가능해서"가 아니라 **아무도 시도하지 않아서**였다 — 필요한 건 아래
// 스무 줄이 전부다.
//
// 막는 것은 둘뿐이고 각각 한 줄로 풀린다:
//
// 1. **룬**(`$state`)은 컴파일이 필요하다 → `compileModule`로 컴파일한다. 이 파일은
//    `$state`와 `$state.snapshot`만 쓰고 `$effect`·`$derived`는 안 쓰므로 이펙트
//    루트가 필요 없다.
// 2. **`store.ts`·`sync.ts`가 하드 import**다 → 컴파일 결과의 import 지정자를
//    같은 디렉터리의 하네스 대역으로 바꾼다.
//
// **`generate: 'client'`인 게 중요하다.** 서버 런타임으로 컴파일하면 `$state`가
// 프록시가 아니라 평범한 객체가 되어, 프록시를 IndexedDB에 넘겨 `DataCloneError`를
// 내던 실제 결함이 **측정되지 않는다.**

import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pid } from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { transform, version as ESBUILD_VERSION } from 'esbuild'
import type { Journal } from './state.svelte.ts'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const CACHE_DIR = join(tmpdir(), 'journal-state-harness')
const require = createRequire(import.meta.url)
const SVELTE_VERSION = JSON.parse(
  readFileSync(require.resolve('svelte/package.json'), 'utf8'),
).version
const SVELTE_RUNTIME = import.meta.resolve('svelte/internal/client')
const HARNESS_SOURCE = readFileSync(fileURLToPath(import.meta.url), 'utf8')

/**
 * 컴파일 캐시 키. **클론 경로와 컴파일러 버전을 반드시 포함한다.**
 *
 * 소스 해시만 쓰면 다른 클론이 만든 산출물을 재사용한다. 그 산출물에는 만든 클론의
 * 절대 경로가 박혀 있어, 테스트가 엉뚱한 클론의 Journal·store·sync를 섞어 부른다.
 * 결과는 거짓 실패이거나, 더 나쁘게는 엉뚱한 코드를 검사하는 거짓 통과다.
 *
 * @param {string} source
 * @param {string} checkout
 * @param {string} svelteVersion
 * @param {string} runtime
 * @param {string} harnessSource
 * @param {string} esbuildVersion
 * @returns {string}
 */
export function harnessCacheKey(
  source: string,
  checkout: string,
  svelteVersion: string,
  runtime: string,
  harnessSource: string,
  esbuildVersion: string,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([source, checkout, svelteVersion, runtime, harnessSource, esbuildVersion]),
    )
    .digest('hex')
    .slice(0, 16)
}

/**
 * 캐시 키에 들어가는 실제 환경값. 테스트가 이 값을 직접 대조한다.
 *
 * @returns {{checkout: string, svelteVersion: string, runtime: string, harnessSource: string, esbuildVersion: string}}
 */
export function harnessCacheIdentity() {
  return {
    checkout: HERE,
    svelteVersion: SVELTE_VERSION,
    runtime: SVELTE_RUNTIME,
    harnessSource: HARNESS_SOURCE,
    esbuildVersion: ESBUILD_VERSION,
  }
}

/**
 * @param {string} source
 * @returns {string}
 */
export function harnessCachePath(source: string): string {
  const { checkout, svelteVersion, runtime, harnessSource, esbuildVersion } =
    harnessCacheIdentity()
  return join(
    CACHE_DIR,
    `${harnessCacheKey(source, checkout, svelteVersion, runtime, harnessSource, esbuildVersion)}.mjs`,
  )
}

let loaded: Promise<{ Journal: new () => Journal }> | null = null

/**
 * 컴파일된 `Journal`을 돌려준다. 여러 번 불러도 한 번만 컴파일한다.
 *
 * @returns {Promise<{ Journal: new () => Journal }>}
 */
export function loadJournal(): Promise<{ Journal: new () => Journal }> {
  if (loaded) return loaded
  loaded = (async () => {
    const source = readFileSync(join(HERE, 'state.svelte.ts'), 'utf8')

    // **소스·클론 경로·컴파일러 버전·런타임·하네스 변환 로직으로 캐시한다.**
    // 컴파일러를 부르는 데 4초 넘게 드는데 이 값들은 대부분의 실행에서 안 바뀐다.
    // 하나라도 바뀌면 자동으로 다시 컴파일된다.
    mkdirSync(CACHE_DIR, { recursive: true })
    const out = harnessCachePath(source)

    if (!existsSync(out)) {
      const { compileModule } = await import('svelte/compiler')
      // `state.svelte.ts`는 룬 모듈이라 Svelte 컴파일 전에 타입을 벗긴다.
      const stripped = await transform(source, {
        loader: 'ts',
        format: 'esm',
        target: 'esnext',
      })
      const { js } = compileModule(stripped.code, {
        filename: 'state.svelte.ts',
        generate: 'client',
      })

      // 상대 지정자를 절대 경로로 바꾼다. `store`·`sync`만 하네스 대역으로 간다.
      const swap: Record<string, string> = {
        './store.ts': 'state.harness.store.ts',
        './sync.ts': 'state.harness.sync.ts',
      }
      let code = js.code.replace(/(["'])\.\/([\w.]+)\.ts\1/g, (_m, quote, name) => {
        const file = swap[`./${name}.ts`] ?? `${name}.ts`
        return `${quote}${pathToFileURL(join(HERE, file)).href}${quote}`
      })
      // 런타임은 조건부 export라 여기서 풀어 박는다.
      code = code.replace(
        /(["'])svelte\/internal\/client\1/g,
        (_m, quote) => `${quote}${SVELTE_RUNTIME}${quote}`,
      )

      // 같은 클론에서 게이트 둘이 겹쳐도 덜 쓰인 파일을 import하지 않는다.
      const tmp = `${out}.${pid}.${Math.random().toString(36).slice(2)}.tmp`
      try {
        writeFileSync(tmp, code)
        renameSync(tmp, out)
      } catch (error) {
        if (!existsSync(out)) throw error
      } finally {
        rmSync(tmp, { force: true })
      }
    }
    return import(pathToFileURL(out).href)
  })()
  return loaded
}

/**
 * 빈 저널 하나와 두 대역을 초기화해 돌려준다.
 *
 * @returns {Promise<{journal: Journal, store: typeof import('./state.harness.store.ts'), sync: typeof import('./state.harness.sync.ts')}>}
 */
export async function freshJournal(): Promise<{
  journal: Journal
  store: typeof import('./state.harness.store.ts')
  sync: typeof import('./state.harness.sync.ts')
}> {
  const [{ Journal }, store, sync] = await Promise.all([
    loadJournal(),
    import('./state.harness.store.ts'),
    import('./state.harness.sync.ts'),
  ])
  store.reset()
  sync.reset()
  const journal = new Journal()
  // `load()`를 거치지 않고 바로 쓰는 테스트를 위해 로드 완료로 둔다 — `#commit`의
  // 빈 레코드 삭제(`F-8`)가 `loaded`를 본다.
  journal.loaded = true
  return { journal, store, sync }
}
