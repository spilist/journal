# Handoff

섹션 제목은 기계가 검증하므로 영어로 둔다. 본문은 한국어다 (AGENTS.md `언어`).

## Workflow Trigger

**사용자가 신호를 줄 때까지 기다린다 — 픽업으로 새 작업을 시작하지 않는다.**

사용자 결정 (2026-08-03):

- **수용 확인은 사용자가 직접 쓰면서 한다.** 「불편하면 내가 리포트하겠다」 —
  `AC-12`·`AC-19`·`AC-23`·`P-6`를 **에이전트가 재촉하지 않는다.** 미확인 상태로
  남아 있는 게 정상이다.
- **가시성 변경은 사용자가 신호를 준다.** 리포는 이미 공개돼 있고 `origin`은
  `https://github.com/spilist/journal`이다. 에이전트가 가시성을 바꾸지 않는다.

다음 세션은 사용자가 가져오는 불편 리포트·공개 문서 정리·새 슬라이스로 시작한다.
사용자가 「한 라운드 더」를 명시하면 아래 `Continuation Capability`의 규칙으로 돈다.

## Continuation Capability

공격적 품질 라운드를 바로 시작할 수 있어야 한다. 규칙은 다음과 같다.

1. 서로 다른 새 렌즈를 병렬로 돌린다. 이미 소진된 각도를 반복하지 않는다.
2. 각 지적에 **반증 패스**를 붙인다. 기본값은 `REFUTED`다.
3. 글자 유실 가능성이 있는 지적은 반증에 실패하면 `CONFIRMED`로 올린다.
4. 지적마다 `파일:행`과 실패 시나리오를 적고, 추측한 수치를 쓰지 않는다.
5. 지적을 리포트로 끝내지 말고 그 자리에서 회귀 테스트로 고정한다. 결함을 되돌려
   넣어 빨간불을 확인한 뒤 고친 판을 다시 돌린다.

이미 쓴 렌즈: 보안·신뢰경계 · 데이터유실 · 처음 온 기여자 · 개념무결성 ·
접근성/모바일 · 동기화 정확성 · 회귀/계약 · 운영/UX · 런타임 성능 · 개발 루프 속도 ·
단순화 · 완결성 비평 · 청크 push 적대 · 전체 diff 상호작용 · 테스트 공백 · 시간 축과
저장소 압박 · 여러 탭/기기 동시성 · 복구 경로와 한국어 IME · 문서와 코드의 인과 역전 ·
dependency upgrade · old service worker tab · 국제화 일반.

과거 라운드의 상세 기록은 [charness-artifacts/quality/](../charness-artifacts/quality/)에
있다. 현재 상태와 어긋날 수 있는 스냅샷이므로 먼저 날짜를 확인한다.

## Current State

- **리포는 public이다.** 주소는 `https://github.com/spilist/journal`이다.
- **관리자 인스턴스는 https://journal.stdy.blog 다.** Cloudflare Access 허용 이메일
  하나와 Worker JWT 검증으로 막는다. `workers_dev: false`다.
- **로컬 재현 경로가 있다.** Node `^22.19.0 || >=24`, `npm ci`, `npm run dev`,
  `npm run gate`가 계정 없이 돈다. 독립 배포는
  [self-hosting.md](./self-hosting.md)에 있다.
- **런타임 의존성은 0개다.** 개발 의존성의 `npm audit`과 lockfile 갱신 상태도 함께
  본다.
- **동기화는 pull 자동·push 수동이다.** 불변식 2는 push에 적용된다.
- **최근 기능은 날짜 단위 이벤트(D24)다.** 에너지 위 한 줄 입력, 그래프 세로 마커와
  툴팁, `## 이벤트` 형식이 들어갔다. 저장소는 `log` 봉투를 빌려 스키마·워커 변경이
  없다.
- **공개 진입 문서에서 운영자 배포 이력을 걷어냈다.** README는 현재 제품과 로컬
  실행을 말하고, 독립 배포는 self-hosting, 사람 확인은 operator-acceptance가 맡는다.

### 아직 사람이 확인하지 않은 것

- **`AC-23`** — applied 방향 충돌 사본. 단위 테스트가 클라이언트·워커를 각각
  고정했지만 종단은 두 기기로 돌려야 한다.
- **`reload()`의 두 탭 병합** — 단위 테스트 둘이 규칙을 고정했지만 실제 브라우저
  탭 둘에서 사본이 붙는 것은 사람이 봐야 한다.
- **청크 push의 실제 D1 종단** — 200일치쯤 지어낸 마크다운으로 큰 가져오기를 올려
  봐야 한다.
- **`AC-12`·`AC-19`·`AC-25`~`AC-27`·UI-1~3·`P-6`** — 절차는
  [operator-acceptance.md](./operator-acceptance.md)에 있다.
- **`*.svelte` 8개와 `sync.ts`·`autogrow.ts`·`main.ts`의 브라우저 경계** —
  `reach` 기준선은 [scripts/reach-baseline.txt](../scripts/reach-baseline.txt)다.
  실제 브라우저 복구·quota/private-mode는 사람 수용으로 남는다. 검색 UI는
  `UI-4`로 한글 IME·결과 이동·재오픈 시 질의 유지를 실제 브라우저에서 봐야 한다.

## Next Session

**아래는 사용자가 자기 속도로 하는 것이다 — 에이전트가 재촉하지 않는다.**

1. **수용 확인** — 절차는 [operator-acceptance.md](./operator-acceptance.md)다.
   `AC-10`·`AC-11`은 관리자 인스턴스에서 닫혔고, `AC-12`·`AC-19`·`AC-23`·
   `AC-25`~`AC-27`과 UI-1~4가 남았다. **`AC-23`이 가장 중요하다.**
2. **pull 자동화를 두 기기로 확인** — 폰에서 고치고 PC 탭으로 돌아왔을 때 받아오는가 ·
   양쪽을 같이 고쳐놓고 돌아왔을 때 분기 배너가 뜨는가 · 올리기 직후 계속 편집하다
   앱을 갔다 와도 메아리 배너가 안 뜨는가.
3. **폰에서 `P-6`** — 기본 창은 4주(28일)다. 나쁘면 `Graph.svelte`의 `STEP`을
   `2 * WEEK`로 내리는 방안이 있다. `P-7`은 에너지 헤더의 「그래프」 버튼으로 해소됐다.
4. **청크 push를 큰 가져오기로 시험** — 200일치쯤 지어낸 마크다운을 가져오고
   「올리기」를 누른다.
5. **남은 프로브 `P-2`** — `P-3`은 우상단 「변경 내역」 diff로 위치를 결정했다.

## Discuss

- **10점 척도를 유지할지**(`A1`). 며칠 써보고 6과 7을 구분해 매기지 않으면 5점으로
  내린다. 스키마는 안 바뀌고 그래프도 `MIN_SCORE`/`MAX_SCORE`만 바뀐다.
- **날짜 범위 export가 정말 필요한지.** 전량 export가 불편하다는 신호가 오면 만든다.
  그래프 창에 묶는 형태는 강결합이라 철회했다.
- **주·월 회고 화면** — 그래프를 써본 뒤 판단한다.
- **`conflict` 사본을 서버로 올릴지** — 지금은 로컬 전용이다.
- **TypeScript 전환 완료 (2026-12-29)** — 소스는 `.ts`, Svelte는 `lang=ts`다.
  검사기는 `tsrs`(TS 7)이고 ESLint는 TS 6 API(`typescript` 별칭)를 나란히 쓴다.
  런타임 의존성 0개는 유지한다.
- **본문 검색 UI를 추가·배포했다 (2026-12-29)** — 헤더 「찾기」가 로컬 레코드의
  사용자 텍스트를 검색한다. 결과는 기존 날짜 이동·고정 노트 열기로 닫히고, 다시 열면
  질의와 결과가 유지된다. 서버·스키마·동기화 변경은 없다. 테스트 218개와
  `npm run gate`를 통과했고 Worker Version ID는
  `416ccf0f-0c0b-44e5-80e2-cf9416e7325a`다. 비인증 `/`·`/api/pull?since=0`·
  `/sw.js`는 모두 Access 302였다
  ([관찰 기록](../charness-artifacts/probe/2026-12-29-search-deploy.json)). 이
  readback은 인증 브라우저 수용을 대신하지 않는다.

## References

- [spec-first-slice.md](./spec-first-slice.md) — **구현 정본.** 스키마·동기화
  프로토콜·수용 기준·프로브
- [roadmap.md](./roadmap.md) — 순서와 우선순위
- [self-hosting.md](./self-hosting.md) — 독립 인스턴스 배포 절차
- [operator-acceptance.md](./operator-acceptance.md) — 사람이 하는 확인
- [아이데이션 정본](../charness-artifacts/ideation/2026-07-26-concept-ideation.md) —
  결정과 그 근거
- [references/sample.md](../references/sample.md) — 정본 형식의 단일 출처. 지어낸
  예시이며 실제 기록을 다시 넣지 않는다
