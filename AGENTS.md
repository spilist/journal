# AGENTS

개인용(n=1) 한국어 저널 앱이다. 이 파일은 **색인**이다. 에이전트는 작업 전에
[운영 원칙](./docs/operating-principles.md)을 읽고, 현재 상태는
[인수인계](./docs/handoff.md)부터 확인한다.

## 문서

| 문서 | 역할 |
|---|---|
| [운영 원칙](./docs/operating-principles.md) | 설계 취향, 요청을 받는 방식, 사적 데이터 규칙 |
| [개발](./docs/development.md) | 스택, 명령, 게이트, 테스트, 타입 검사 |
| [문서](./docs/documentation.md) | 문서 소유권과 링크 규약 |
| [결정](./docs/decisions.md) | 결정의 정본과 읽는 순서 |
| [로드맵](./docs/roadmap.md) | 현재 우선순위와 미룬 것 |
| [인수인계](./docs/handoff.md) | 현재 상태, 막힌 지점, 사람만 하는 확인 |
| [구현 계약](./docs/spec-first-slice.md) | 스키마·동기화 프로토콜·수용 기준 |
| [독립 인스턴스](./docs/self-hosting.md) | 자기 Cloudflare에 배포하는 절차 |
| [운영자 수용 확인](./docs/operator-acceptance.md) | 브라우저·기기에서 사람이 하는 확인 |
| [기여](./CONTRIBUTING.md) | 외부 기여의 경계 |

## 이 리포의 성격

사용자 한 명이 쓰고 한 명이 읽는다. **멀티유저·공유·유료화·바이럴은 범위 밖이다.**

하는 일은 둘뿐이다.

1. **복붙을 없앤다.** 메모장에서 저널로 옮기는 두 번째 손을 없앤다.
2. **에너지 레벨을 추적한다.** 텍스트에 박힌 점수를 값으로 꺼낸다.

제안이 이 둘 중 하나에 닿지 않으면 범위 밖이다. 코드는 공개돼 있고, 외부 기여의 경계는
[CONTRIBUTING.md](./CONTRIBUTING.md)에 있다.

## 언어

- 사람이 읽는 문서·커밋 메시지·응답: **한국어**
- 코드·식별자·주석: 영어. 도메인 용어가 영어로 자연스러우면 영어를 쓴다.
- 아래 기계 계약 조항은 **검증되는 계약 텍스트이므로 영어로 유지한다.**

## 설계 불변식

**위반 제안은 거부한다.**

1. **오프라인이 기본이다.** 로컬 저장소가 작업 정본이고 D1은 동기화 대상이다.
   네트워크 없이 앱이 완전히 동작해야 하며, 온라인일 때만 되는 기능은 동기화 자체
   말고 없어야 한다.
2. **push는 사람이 누른다.** 상시 자동 push는 없다. 비파괴적인 pull은 자동으로 해도
   된다.
3. **사용자가 쓴 글자를 잃지 않는다.** 충돌에서 진 쪽도 `conflict` 사본으로 남기고,
   파싱에 실패해도 원문을 버리지 않는다.
4. **앱에 LLM을 넣지 않는다.** 회고 보조가 필요하면 export한 마크다운을 앱 밖에서 쓴다.

## Commit Discipline

- Commit meaningful implementation/workflow slices as they finish, so a long
  autonomous run does not leave the whole implementation uncommitted.
- Keep commits scoped.
- Do not report a task-completing goal as done while meaningful work remains
  uncommitted, unless the deferral is explicit.
- Meaningful changes under `charness-artifacts/` are **repo state** and commit
  targets. Current-pointer helpers should no-op when the **canonical content**
  has not changed.
- **Never commit journal content.** No exported journal data, database dumps, or
  fixtures containing real entries. `references/sample.md` is a **fabricated**
  format example, not an exception to this rule.
- The GitHub remote (`origin`) is **public** (`spilist/journal`). Every commit
  is world-readable and permanently indexable as soon as it is pushed. Treat that
  as the reason the rule above is strict, not as a reason to relax it.

## Subagent Delegation

`explicit user delegation request` — this repo uses bounded fresh-eye / critique
subagent review as a stop gate, and that bounded scope is **already delegated** by
this repo contract. Agents should not wait for a **second user message** asking for
delegation.

Scope: task-completing `setup`, `quality`, `critique`, `release`, and GitHub `issue`
resolution/closeout review runs.

When the **host blocks** subagent spawning, report that restriction explicitly
instead of substituting a **same-agent pass**.

Run reviewers **synchronously** (`run_in_background: false`). A background run
has delivered only the idle signal with the report body lost, and there is no
supported way to retrieve it afterward.

## Dynamic Workflows

Dynamic-workflow use (the Workflow tool) and multi-agent orchestration are
standing-approved when they genuinely earn their cost: fan-out coverage,
adversarial confidence, or scale one context cannot hold.

Appropriateness stays the agent's judgment. **Scale to the task** — this is an
n=1 personal journal app; attaching dozens of agents to it is almost always
overkill.

## Skill Routing

At session start, a pickup follows docs/handoff.md `## Workflow Trigger`; otherwise choose the durable workflow directly from installed skill metadata and model judgment. If hidden support/integration availability is unclear, run the read-only `charness catalog list --repo-root <repo> --summary` inventory. Treat its facts only as inventory; if the command returns nonzero, report the command failure. When a request names an external URL or source, use `gather` before deciding; validation closeout or operator-reading tests go through `quality`.

The SessionStart hook may inject this context when installed; this block is the fallback when it is absent.

External agents do not need `charness`, `gather`, or any private skill to contribute. The public path is `CONTRIBUTING.md` + `npm run gate`; if a support command is unavailable, follow this file directly and report the missing tool instead of inventing a substitute workflow.
