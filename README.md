# journal

> 메모장에서 저널로 복붙하던 일을 없애는 오프라인 우선 개인용 앱. 텍스트에 박혀
> 보이지 않던 에너지 점수를 값으로 꺼낸다.

## 하는 일

1. **복붙을 없앤다.** 폰에서 쓴 것이 정본이고, 마크다운으로 언제든 나갈 수 있다.
2. **에너지를 추적한다.** 인지·정서·육체 점수를 원터치로 넣고 흐름을 본다.

기록이 쌓이면 **찾기**로 본문을 검색해 그날로 이동한다.

날짜 하나는 블록 넷이다 — **잊지 않을 것**(제목과 본문을 직접 씀) · **에너지**(점수는
버튼, 이유는 텍스트) · **어제**(전날의 「오늘」을 읽기 전용으로 봄) · **오늘**. 형식의
정본은 [references/sample.md](./references/sample.md)다.

## 원칙

오프라인이 기본이고, push는 사람이 누르며, 쓴 글자를 잃지 않고, 앱에 LLM을 넣지
않는다. 자세한 판정 기준은 [운영 원칙](./docs/operating-principles.md)에 있다.

## 로컬에서 돌리기

Node `^22.19.0 || >=24`가 필요하다(`.nvmrc`는 `24`).

```bash
npm ci
npm run dev          # http://localhost:5173
npm run gate         # test → reach → lint → check → build
```

Cloudflare 계정 없이 기록·그래프·가져오기·내려받기·게이트가 모두 돈다. 개발 서버에는
`/api/*`가 없으므로 동기화만 배포본에서 확인한다. 이때 뜨는 「로그인이 만료됐습니다」
배너는 정상이며 편집·저장·export를 막지 않는다.

**런타임 의존성 0개.** 그래프도 SVG로 직접 그렸다.

## 문서

- [독립 인스턴스 만들기](./docs/self-hosting.md) — 자기 Cloudflare에 동기화까지 배포
- [구현 계약](./docs/spec-first-slice.md) — 스키마·동기화 프로토콜·수용 기준
- [운영자 수용 확인](./docs/operator-acceptance.md) — 사람이 하는 브라우저·기기 확인
- [로드맵](./docs/roadmap.md) — 현재 상태와 우선순위
- [AGENTS.md](./AGENTS.md) — 에이전트 안내와 문서 색인
- [CONTRIBUTING.md](./CONTRIBUTING.md) — 기여의 경계

라이선스는 [MIT](./LICENSE)다.
