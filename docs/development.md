# 개발

스택·명령·검증의 정본이다. 독립 인스턴스 배포는 [self-hosting.md](./self-hosting.md),
사람이 하는 확인은 [operator-acceptance.md](./operator-acceptance.md)에 있다.

## 스택

| 항목 | 선택 |
|---|---|
| 프레임워크 | Svelte 5 (룬) + Vite. SvelteKit 아님 — SPA 하나면 충분하다 |
| 언어 | TypeScript. `.ts` + Svelte `lang=ts` |
| 타입 검사 | `tsrs`(TS 7) + `svelte-check --tsgo`. ESLint는 TS 6 API를 나란히 쓴다 |
| 포맷터 | **Prettier 안 씀.** 린터가 취향을 다투면 신호가 잡음에 묻힌다 |
| 린트 | eslint + typescript-eslint + eslint-plugin-svelte 권장 설정 |
| 테스트 | `node --test`. 순수 함수와 워커 경계를 Node에서 검증한다 |
| 배포 | Cloudflare Workers + `wrangler deploy`, 정적 자산은 `assets` |
| DB | D1. 스키마는 `worker/schema.sql` |
| 의존성 | **런타임 0개.** 개발 의존성도 필요할 때만 넣는다 |

Node `^22.19.0 || >=24`가 필요하다(`.nvmrc`는 `24`). lockfile 그대로 설치하려면
`npm ci`를 쓴다.

## 명령

```bash
npm ci
npm run dev          # Vite만. /api/*는 없다
npm test             # Node 테스트
npm run reach        # 테스트가 로드하지 않는 프로덕션 파일 래칫
npm run lint         # eslint + 마크다운 링크·AC ID 검사
npm run check        # svelte-check + 워커 tsc
npm run build        # Vite build + 서비스워커 생성
npm run gate         # 위 다섯을 순서대로
```

`npm run check`의 워커 검사는 `tsrs -p worker/tsconfig.json`이다. `svelte-check`는
`--tsgo`로 `tsrs`를 쓰고, ESLint는 `typescript-eslint`가 아직 TS 7을 지원하지 않아
TS 6 API를 별도로 둔다.

## 게이트

`npm run gate`는 `test` → `reach` → `lint` → `check` → `build`를 `&&`로 잇는다.
앞이 실패하면 뒤는 돌지 않는다. 여러 게이트가 같이 깨졌을 법하면 각각 따로 부른다.

**훅으로 자동화하지 않는다.** 커밋 전에 사람이나 에이전트가 부른다.

### reach

`reach`는 줄 커버리지가 아니라 **도달 가능성**을 잰다. 테스트가 로드조차 하지 않는
프로덕션 파일 목록이 [기준선](../scripts/reach-baseline.txt)보다 늘면 실패하고,
줄었는데 기준선을 조이지 않아도 실패한다. **줄어드는 방향으로만 움직인다.**

줄 커버리지를 쓰지 않는 이유: 2026-08-03 실측에서 Node 커버리지가 97.54%를 냈지만,
그건 테스트가 로드한 파일만 센 값이었다. 프로덕션 4279줄 중 실제로 닿는 것은
1113줄(26%)이었고 나머지는 리포트에 나오지도 않았다.

### 워커 테스트

워커 테스트는 [worker/tsconfig.json](../worker/tsconfig.json)의 `exclude`로 타입
검사에서 빠져 있다. 그 설정은 Workers 타입만 보는데 테스트는 Node에서 돌아
`node:test`·`Buffer`를 쓴다. 둘을 같이 넣으면 `@types/node`가 `node_modules`의
타입까지 끌고 와 검사가 리포 밖에서 터진다. 잃는 것은 그 파일들의 타입 검사뿐이고
eslint와 `npm test`는 그대로 본다.

## 로컬의 경계

`npm run dev`는 Vite만 띄운다. `/api/*`가 없으므로 동기화만 배포본에서 확인한다.
개발 서버의 「로그인이 만료됐습니다」 배너는 정상이고, 편집·저장·export를 막지 않는다.

Worker가 Cloudflare Access의 JWT를 검증하므로 로컬에서 인증 경로를 재현하지 않는다.
그래서 `wrangler dev`·로컬 D1 스크립트를 일부러 두지 않았다.

## 리뷰

지적을 리포트로 끝내지 말고 그 자리에서 회귀 테스트로 고정한다. 결함을 되돌려 넣어
빨간불을 확인한 뒤 고친 판을 다시 돌린다. 지적마다 `파일:행`과 실패 시나리오를 적고,
추측한 수치를 쓰지 않는다.

각 지적에는 **반증 패스**를 붙인다. 기본값은 `REFUTED`다. 다만 글자 유실 가능성이
있는 지적은 반증에 실패하면 `CONFIRMED`로 올린다 — "드물다"는 이유로 내리지 않는다.
