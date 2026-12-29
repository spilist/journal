# State Harness Cross-Clone Cache Debug
Date: 2026-12-29

## Problem

같은 리포를 두 번 클론하면 두 번째 클론의 `state.test.js`가 22개 실패했다. 첫 클론은
200개 테스트가 통과했다. 실제 저널 본문은 쓰지 않았고, 지어낸 테스트 픽스처만 썼다.

## Correct Behavior

Given 두 클론의 `state.svelte.js` 소스가 같아도, when 각각의 하네스가 컴파일 캐시를
쓰면, then 각 클론은 자기 `Journal`·`state.harness.store.js`·`state.harness.sync.js`를
로드해야 한다. 컴파일러 버전이 바뀌어도 낡은 산출물을 쓰지 않아야 한다.

## Observed Facts

- `src/lib/state.harness.js`의 캐시 파일명은 `state.svelte.js` 소스 해시만 썼다.
- 컴파일 결과에는 `HERE`로 만든 클론 절대 경로와 `import.meta.resolve`의 Svelte 런타임
  절대 경로가 박혔다.
- 첫 클론이 만든 캐시를 두 번째 클론이 재사용하면서, `freshJournal()`은 두 번째 클론의
  store/sync를 reset하는데 `Journal`은 첫 클론의 store/sync를 import했다.
- 공유 캐시를 지운 뒤 같은 두 번째 클론에서 200개가 통과했다.

## Reproduction

1. 클론 A에서 `npm ci`와 `npm test`를 돌려 캐시를 만든다.
2. 같은 소스의 클론 B에서 `npm ci`와 `npm test`를 돌린다.
3. 수정 전에는 B가 22개 실패하고, 캐시 디렉터리를 지우면 통과한다.

## Candidate Causes

- 캐시 키가 소스만 보고 클론 경로를 보지 않는다.
- 캐시 키가 Svelte 컴파일러 버전을 보지 않는다.
- `freshJournal()`이 클론별 store/sync를 reset하지만 컴파일된 `Journal`은 다른 클론의
  store/sync를 가리킨다.
- 의존성 갱신 자체가 상태 로직을 깼을 가능성 — 캐시 삭제 후 같은 의존성에서 통과해
  기각했다.

## Hypothesis

캐시 키에 클론 경로·Svelte 버전·런타임 경로·하네스 소스를 넣으면 두 클론이 서로의
산출물을 재사용하지 않는다 | disconfirmer: 키 함수에 이 값을 바꿔 넣어도 키가 같으면
실패하고, 두 클론 테스트가 캐시를 지우지 않고 모두 통과해야 한다.

## Verification

- confirmed — `harnessCacheKey()`가 같은 입력에는 같고, 클론 경로·컴파일러 버전이
  달라지면 다른 키를 낸다.
- confirmed — 두 클론에서 캐시를 공유한 채 각각 `npm ci`와 `npm test`를 돌려
  208개 테스트가 모두 통과했고, 캐시 산출물도 클론별로 두 개 생겼다. 같은 클론에서
  `npm test` 둘을 동시에 돌려도 둘 다 통과했고 캐시 산출물은 하나였다. 작업 클론의
  `npm run gate`도 별도로 통과했다.

## Root Cause

1. 캐시 생산자는 소스만 키로 썼다.
2. 산출물 소비자는 클론 절대 경로가 박힌 모듈을 import했다.
3. 그 결과 캐시 적중이 "같은 소스"를 넘어 "같은 클론·같은 컴파일러"까지 거짓으로
   주장했다.
4. 게이트는 단일 클론만 검증해서 이 교차-클론 불변식을 보지 못했다.

## Invariant Proof

- Invariant: 캐시 적중은 동일 소스·클론 경로·Svelte 컴파일러 버전·런타임 절대
  경로·하네스 변환 로직일 때만 유효하다. 쓰기는 원자적이어야 한다.
- Producer Proof: `harnessCacheKey()` 단위 테스트가 다섯 입력을 구분하고,
  `harnessCacheIdentity()`가 실제 환경값을 경로에 반영하는지 대조한다.
- Final-Consumer Proof: 두 클론이 공유 캐시에서 각각 208개 테스트를 통과했고,
  같은 클론의 동시 실행 둘도 통과했다.
- Non-Claims: 다른 OS·다른 tmpdir 정책은 이 확인의 범위가 아니다.

## Detection Gap

기존 게이트는 한 클론만 봤다. 캐시 키 단위 테스트와 두 클론 수동 재현이 가장 작은
검출면이다. `npm run lint`·`check`·`build`는 이 의미 경계를 잡지 못한다.

## Sibling Search

- same layer: `gen-sw.mjs`도 빌드 산출물을 만들지만 클론 간 모듈 캐시를 공유하지 않는다 |
  decision: intentional boundary | proof: 산출물이 `dist/` 아래 클론 소유다.
- abstraction up: `state.harness.js`의 `loaded`는 프로세스 안 캐시일 뿐 클론 간 공유가
  없다 | decision: intentional boundary | proof: 모듈 인스턴스는 클론별 프로세스다.
- specialization down: `state.harness.store.js`·`state.harness.sync.js`는 절대 경로로
  주입되는 대역이다 | decision: same bug, fix now | proof: 캐시 키에 클론 경로를 넣었다.
- mental-model sibling: 다른 테스트의 동적 import 캐시도 클론을 가로지르지 않는다 |
  decision: diagnostic-only | proof: Node 모듈 캐시는 프로세스 범위다.

## Seam Risk

- Interrupt ID: none
- Risk Class: false-green test verdict
- Seam: 테스트 컴파일 캐시 생산자 → Node 모듈 소비자
- Disproving Observation: 두 클론 전체 게이트 통과
- What Local Reasoning Cannot Prove: 다른 OS의 rename 교체 semantics와 tmpdir 정리 정책
- Generalization Pressure: monitor

## Interrupt Decision

- Resolution: resolved
- Critique Required: yes
- Next Step: independent review
- Handoff Artifact: none

## Prevention

캐시 키는 소스만이 아니라 **클론 경로·컴파일러 버전·런타임 절대 경로·하네스 변환
로직**을 포함한다. 하나라도 바뀌면 자동으로 다시 컴파일하고, 임시 파일에 쓴 뒤
rename한다. 새 하네스 캐시를 추가할 때도 "다른 클론이 이 파일을 집어도 안전한가"를
먼저 묻는다.
