# 인수인계

현재 상태와 막힌 지점만 남긴다. 규칙은 [AGENTS.md](../AGENTS.md)와 `docs/`의 각
정본을 본다.

## 시작 규칙

**사용자가 신호를 줄 때까지 기다린다 — 픽업으로 새 작업을 시작하지 않는다.**

- **수용 확인은 사용자가 직접 쓰면서 한다.** 「불편하면 내가 리포트하겠다」 —
  `AC-12`·`AC-19`·`AC-23`·`P-6`를 에이전트가 재촉하지 않는다.
- **가시성 변경은 사용자가 신호를 준다.** 리포는 이미 공개돼 있고 `origin`은
  `https://github.com/spilist/journal`이다. 에이전트가 가시성을 바꾸지 않는다.

다음 세션은 사용자가 가져오는 불편 리포트·문서 정리·새 슬라이스로 시작한다.

## 현재 상태

- **리포는 public이다.** 주소는 `https://github.com/spilist/journal`이다.
- **관리자 인스턴스는 https://journal.stdy.blog 다.** Cloudflare Access 허용 이메일
  하나와 Worker JWT 검증으로 막는다. `workers_dev: false`다.
- **로컬 재현 경로가 있다.** Node `^22.19.0 || >=24`, `npm ci`, `npm run dev`,
  `npm run gate`가 계정 없이 돈다. 독립 배포는
  [self-hosting.md](./self-hosting.md)에 있다.
- **런타임 의존성은 0개다.** 개발 의존성의 `npm audit`과 lockfile 갱신 상태도 함께
  본다.
- **동기화는 pull 자동·push 수동이다.** 불변식 2는 push에 적용된다.
- **소스와 테스트는 TypeScript다.** 검사기는 `tsrs`(TS 7)이고 ESLint는 TS 6 API를
  나란히 쓴다.
- **본문 검색 UI를 추가·배포했다.** 헤더 「찾기」가 로컬 레코드의 사용자 텍스트를
  검색한다. 결과는 기존 날짜 이동·고정 노트 열기로 닫히고, 다시 열면 질의와 결과가
  유지된다. 서버·스키마·동기화 변경은 없다.
- **공개 진입 문서에서 운영자 배포 이력을 걷어냈다.** README는 현재 제품과 로컬
  실행을 말하고, 독립 배포는 self-hosting, 사람 확인은 operator-acceptance가 맡는다.

## 아직 사람이 확인하지 않은 것

- **`AC-23`** — applied 방향 충돌 사본. 단위 테스트가 클라이언트·워커를 각각
  고정했지만 종단은 두 기기로 돌려야 한다.
- **`reload()`의 두 탭 병합** — 단위 테스트 둘이 규칙을 고정했지만 실제 브라우저
  탭 둘에서 사본이 붙는 것은 사람이 봐야 한다.
- **청크 push의 실제 D1 종단** — 200일치쯤 지어낸 마크다운으로 큰 가져오기를 올려
  봐야 한다.
- **`AC-12`·`AC-19`·`AC-25`~`AC-27`·UI-1~4·`P-6`·두 기기 pull** — 절차는
  [operator-acceptance.md](./operator-acceptance.md)에 있다.
- **브라우저 경계** — `reach` 기준선은
  [scripts/reach-baseline.txt](../scripts/reach-baseline.txt)다. 실제 브라우저
  복구·quota/private-mode는 사람 수용으로 남는다. 검색 UI는 `UI-4`로 한글 IME·결과
  이동·재오픈 시 질의 유지를 확인한다.

## 다음 논의

- **10점 척도를 유지할지**(`A1`). 며칠 써보고 6과 7을 구분해 매기지 않으면 5점으로
  내린다. 스키마는 안 바뀌고 그래프도 `MIN_SCORE`/`MAX_SCORE`만 바뀐다.
- **날짜 범위 export가 정말 필요한지.** 전량 export가 불편하다는 신호가 오면 만든다.
  그래프 창에 묶는 형태는 강결합이라 철회했다.
- **주·월 회고 화면** — 그래프를 써본 뒤 판단한다.
- **`conflict` 사본을 서버로 올릴지** — 지금은 로컬 전용이다.

## 참조

- [spec-first-slice.md](./spec-first-slice.md) — **구현 정본.** 스키마·동기화
  프로토콜·수용 기준·프로브
- [roadmap.md](./roadmap.md) — 순서와 우선순위
- [self-hosting.md](./self-hosting.md) — 독립 인스턴스 배포 절차
- [operator-acceptance.md](./operator-acceptance.md) — 사람이 하는 확인
- [ideation.md](./ideation.md) — 결정과 그 근거
- [references/sample.md](../references/sample.md) — 정본 형식의 단일 출처. 지어낸
  예시이며 실제 기록을 다시 넣지 않는다
