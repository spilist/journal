# 독립 인스턴스 만들기

이 문서는 **이 리포만으로 자기 Cloudflare 계정에 동기화까지 되는 인스턴스를 세우는
절차**다. 로컬에서 쓰기·읽기·가져오기·내려내기만 할 거면 이 문서가 필요 없다 —
[README의 「로컬에서 돌리기」](../README.md)만 보면 된다.

여기 나오는 도메인·이메일·데이터베이스 ID는 전부 자리표시자다. 도메인·D1 ID·AUD는
비밀이 아니므로 **fork에 커밋해도 된다.** 대신 `.env`·허용 이메일·저널 본문은
커밋하지 않는다.

## 준비물

- Node `^22.19.0 || >=24` (리포의 `.nvmrc`는 `24`)
- npm
- Cloudflare 계정과 API 토큰 또는 `wrangler login` 세션
- Cloudflare에 붙은 도메인 존 — 예: `example.com`
- Cloudflare Zero Trust Access를 쓸 수 있는 같은 계정

동기화는 **커스텀 도메인 + Access**를 전제로 한다. `workers_dev: false`는 보안
설정의 일부이므로 켜지 않는다. `*.workers.dev`가 열리면 Access를 우회하는 주소가
하나 더 생긴다.

## 1. 의존성 설치

GitHub에서 fork한 뒤 자기 fork를 클론한다.

```bash
git clone https://github.com/<YOUR_ACCOUNT>/journal.git
cd journal
npm ci
npx wrangler login   # 브라우저 OAuth. API 토큰을 쓸 거면 대신 .env를 준비한다
```

API 토큰을 쓰려면 [.env.example](../.env.example)을 `.env`로 복사하고 값을 채운다.
대시보드에서 Custom API token을 만들 때 다음 권한을 준다.

| 범위 | 권한 |
|---|---|
| Account | `D1:Edit` · `Workers Scripts:Edit` · `Account Settings:Read` |
| Zone | `Zone:Read` · `DNS:Edit` · `Workers Routes:Edit` |

Account resources는 해당 계정, Zone resources는 해당 도메인 존으로 좁힌다. Access
애플리케이션을 대시보드에서 만들므로 Access 쓰기 권한은 토큰에 필요 없다. 계정 ID는
`npx wrangler whoami`로 확인한다. `.env`는 추적되지 않는다.

## 2. D1 만들기

```bash
npx wrangler d1 create journal-db
```

Wrangler가 설정 파일에 바인딩을 추가할지 물으면 **No**를 고른다 — 이 리포에는 이미
`DB` 바인딩이 있다. 출력된 `database_id`를 [wrangler.jsonc](../wrangler.jsonc)의
`d1_databases[0].database_id`에 넣는다. `database_name`을 바꿨다면 `package.json`의
`db:schema` 스크립트에 있는 이름도 같이 바꾼다.

## 3. Access 애플리케이션 만들기

Zero Trust 대시보드에서 **Access → Applications → Add an application →
Self-hosted**를 고른다.

| 항목 | 값 |
|---|---|
| Application domain | `journal.example.com` — 실제로 쓸 호스트명 |
| Session Duration | `1 month` |
| Policy | `Allow` · Include → **Emails** → `<YOUR_EMAIL>` |
| Login method | One-time PIN이면 충분하다 |

만들고 나면 **Application Audience (AUD) Tag**가 나온다. 다음 두 값을
[wrangler.jsonc](../wrangler.jsonc)의 `vars`에 넣는다.

- `ACCESS_TEAM_DOMAIN`: `<YOUR_TEAM>.cloudflareaccess.com`
- `ACCESS_AUD`: 위에서 복사한 AUD

AUD는 비밀이 아니라 검증 대상을 가리키는 식별자다. 반면 허용 이메일은 리포에
넣지 않고 Worker 시크릿으로 둔다.

## 4. 라우트와 스키마 적용

[wrangler.jsonc](../wrangler.jsonc)의 `routes[0].pattern`을
`journal.example.com`처럼 자기 호스트명으로 바꾼다. 존이 같은 Cloudflare 계정에
있어야 커스텀 도메인이 붙는다.

그다음 원격 D1에 스키마를 적용한다.

```bash
npm run db:schema
```

[worker/schema.sql](../worker/schema.sql)은 `IF NOT EXISTS`를 쓰므로 다시 실행해도
된다.

## 5. 배포하고 허용 이메일 넣기

```bash
npm run deploy
npx wrangler secret put ALLOWED_EMAIL
```

`ALLOWED_EMAIL`에는 Access 정책에 넣은 것과 **같은 이메일**을 넣는다. 이 값은
`vars`가 아니라 시크릿이어야 하며, `wrangler deploy`가 자동으로 주입하지 않는다.
시크릿을 넣기 전에는 동기화 요청이 모두 401이 될 수 있다. 로컬 편집과 export는
영향받지 않는다.

새 Worker에서는 위 순서대로 하면 된다. 예전 판에서 `ALLOWED_EMAIL`을 `vars`에
두고 있었다면, 그 이름을 vars에서 뺀 판을 먼저 배포한 뒤 시크릿을 넣어야 한다.

## 6. 첫 사용

1. `https://journal.example.com`을 열고 Access 인증을 통과한다.
2. 폰에서는 홈 화면에 추가한다.
3. 기존 저널이 있으면 「가져오기」에 붙여 넣고, **해석하지 못한 줄이 0인지** 확인한다.
4. 저장한 뒤 「↑ 올리기」를 누른다. 큰 저널은 200개씩 나눠 보내므로, 중간에 끊기면
   다시 눌러 남은 것을 보낸다.
5. [운영자 수용 확인](./operator-acceptance.md)을 자기 인스턴스에서 한 번씩 돌린다.

## 갱신

원본 리포를 `upstream`으로 등록한다(최초 1회). 자기 도메인·D1 ID·AUD 변경은 별도
커밋으로 유지하고, 그 위에 원본 변경을 얹는다.

```bash
git remote add upstream https://github.com/spilist/journal.git   # 최초 1회
git pull --rebase upstream main
npm ci
npm run gate
npm run deploy
```

같은 줄이 충돌하면 자기 값을 남긴다. `.env`와 허용 이메일은 커밋하지 않는다.

스키마가 바뀐 판이면 배포 전에 `npm run db:schema`도 다시 실행한다. 시크릿은 계정에
남아 있으므로 다시 넣지 않는다.

새 판에 `worker/migrations/*.sql`이 추가됐으면 **아직 적용하지 않은 파일을 날짜순으로
한 번씩** 실행한다. 새 인스턴스는 `schema.sql`에 최신 전체 상태가 들어 있으므로
마이그레이션을 다시 돌리지 않는다.

```bash
npx wrangler d1 execute journal-db --remote --file=worker/migrations/<파일>.sql
```

## 자주 막히는 자리

- **로컬에서 `/api/*`가 안 된다** — 정상이다. `npm run dev`는 Vite만 띄운다.
  동기화와 Worker 인증은 배포본에서 확인한다.
- **모든 동기화가 「로그인이 만료됐습니다」로 보인다** — `ALLOWED_EMAIL` 시크릿이
  없거나 Access 정책의 이메일과 다르다. `npx wrangler secret list`로 존재를 확인한다.
- **Access는 통과하는데 Worker가 401을 낸다** — `ACCESS_TEAM_DOMAIN`,
  `ACCESS_AUD`, `ALLOWED_EMAIL`이 서로 다른 앱·이메일을 가리키는지 본다.
- **도메인이 붙지 않는다** — 존이 같은 계정에 있는지, `routes[0].pattern`이
  실제 호스트명인지 확인한다.
