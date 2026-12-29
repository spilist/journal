# AGENTS

이 파일은 **에이전트 운영 계약과 문서 색인**이다. 프로젝트 개요는
[README.md](./README.md)에 있다. 작업 전에 [운영 원칙](./docs/operating-principles.md)을
읽고, 개발·검증은 [개발 문서](./docs/development.md)를 본다.

## 문서

| 문서 | 역할 |
|---|---|
| [운영 원칙](./docs/operating-principles.md) | 설계 불변식, 설계 취향, 사적 데이터 규칙 |
| [개발](./docs/development.md) | 스택, 명령, 게이트, 테스트, 타입 검사 |
| [문서](./docs/documentation.md) | 문서 소유권과 링크 규약 |
| [결정](./docs/decisions.md) | 결정의 정본과 읽는 순서 |
| [로드맵](./docs/roadmap.md) | 현재 우선순위와 미룬 것 |
| [인수인계](./docs/handoff.md) | 현재 상태, 막힌 지점, 사람만 하는 확인 |
| [구현 계약](./docs/spec-first-slice.md) | 스키마·동기화 프로토콜·수용 기준 |
| [독립 인스턴스](./docs/self-hosting.md) | 자기 Cloudflare에 배포하는 절차 |
| [운영자 수용 확인](./docs/operator-acceptance.md) | 브라우저·기기에서 사람이 하는 확인 |
| [기여](./CONTRIBUTING.md) | 외부 기여의 경계 |

## 언어

- 사람이 읽는 문서·커밋 메시지·응답: **한국어**
- 코드·식별자·주석: 영어. 도메인 용어가 영어로 자연스러우면 영어를 쓴다.
- 아래 운영 계약 조항은 영어로 유지한다.

## Commit Discipline

- Commit meaningful implementation/workflow slices as they finish, so a long
  autonomous run does not leave the whole implementation uncommitted.
- Keep commits scoped.
- Do not report a task-completing goal as done while meaningful work remains
  uncommitted, unless the deferral is explicit.
- **Never commit journal content.** No exported journal data, database dumps, or
  fixtures containing real entries. `references/sample.md` is a **fabricated**
  format example, not an exception to this rule.
- The GitHub remote (`origin`) is **public** (`spilist/journal`). Every commit
  is world-readable and permanently indexable as soon as it is pushed. Treat that
  as the reason the rule above is strict, not as a reason to relax it.

## Subagent Delegation

Use bounded fresh-eye review as a stop gate for task-completing changes. This repo
already delegates that scope; agents should not wait for a second request.

When the **host blocks** subagent spawning, report that restriction explicitly
instead of substituting a **same-agent pass**.

Run reviewers **synchronously** (`run_in_background: false`). A background run
can deliver only the idle signal with the report body lost, and there may be no
supported way to retrieve it afterward.

## Dynamic Workflows

Dynamic-workflow use (the Workflow tool) and multi-agent orchestration are
standing-approved when they genuinely earn their cost: fan-out coverage,
adversarial confidence, or scale one context cannot hold.

Appropriateness stays the agent's judgment. **Scale to the task** — this is an
n=1 personal journal app; attaching dozens of agents to it is almost always
overkill.

## Workflow

- Start with [docs/handoff.md](./docs/handoff.md), this file, and
  [docs/operating-principles.md](./docs/operating-principles.md).
- Use the host's available skills and tools when they fit the task. No private
  skill or external service is required to contribute.
- External agents need only [CONTRIBUTING.md](./CONTRIBUTING.md) and
  `npm run gate`. If a support tool is unavailable, follow this file directly and
  report the missing tool instead of inventing a substitute workflow.
