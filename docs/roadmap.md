# Roadmap

결정의 정본은 [아이데이션](./ideation.md),
구현 계약의 정본은 [spec-first-slice.md](./spec-first-slice.md)다. 이 문서는 **순서와
우선순위만** 말한다. 현재 상태와 막힌 지점도 이 문서에서 함께 본다.

## 현재 상태

- 리포는 public이고 관리자 인스턴스가 배포돼 있다. 소스와 테스트는 TypeScript,
  검사기는 `tsrs`(TS 7)다. 런타임 의존성은 0개다.
- 본문 검색 UI까지 들어갔다. 서버·스키마·동기화 변경은 없다.
- 남은 것은 사람만 할 수 있는 수용 확인과 실제 경계 시험이다. 절차는
  [operator-acceptance.md](./operator-acceptance.md)에 있다.

## 지금 — 순서대로

1. **수용 확인** — `AC-23`이 가장 중요하다. 그다음 `AC-12`·`AC-19`·`AC-25`~`AC-27`과
   UI-1~4다. 절차는 [operator-acceptance.md](./operator-acceptance.md)에 있다.
2. **실제 경계 확인** — 폰에서 `P-6`, 두 탭의 `reload()` 병합, 두 기기의 pull
   자동화, 청크 push의 실제 D1 종단이다.
3. **남은 프로브 `P-2`** — 단일 출처는
   [spec-first-slice.md](./spec-first-slice.md)의 `## Probe Questions`다. `P-3`은
   우상단 「변경 내역」 diff로 해소했다.

## 의도적으로 미룬 것

- **주·월 회고 화면** — 그래프를 실제로 써본 뒤 판단한다.
- **`conflict` 사본을 서버로 올리기** — 지금은 로컬 전용이다.
- **날짜 범위 export** — 전체 export가 불편하다는 신호가 오면 만든다. 그래프 창에
  묶는 형태는 강결합이라 철회했다.
- **CI · 훅 자동화 · Prettier** — n=1 리포다. 수동 `npm run gate`는 이미 있다.

## 영구적으로 하지 않는 것

멀티유저 · 공유 · 유료화 · 회원가입 · **앱 내 LLM**.
