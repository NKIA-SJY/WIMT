# 크리스마스 트리 편지 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 가입한 사용자가 자기 트리를 만들고 링크를 공유하면, 지인들이 장식+편지를 걸고, 트리 주인은 2026-12-25 00:00 KST에 편지를 여는 무료 웹 서비스를 2026-12-20까지 공개한다.

**Architecture:** React SPA(Cloudflare Pages)가 Supabase(Auth + Postgres)를 supabase-js RPC로만 호출한다. 모든 테이블은 RLS로 직접 접근이 막혀 있고 `security definer` 함수가 유일한 입구다. 장식 이미지는 Cloudflare Worker(Hono)를 거쳐서만 R2에 쓰고 읽는다. Worker는 사용자 JWT로 Supabase RPC를 호출해 인증·한도를 확인한다.

**Tech Stack:** React 19 + Vite + TypeScript + react-router, @supabase/supabase-js, Hono(Workers), Cloudflare R2/Pages, Supabase CLI(로컬 Docker) + pgTAP, Vitest. 글꼴 @fontsource/bayon, @fontsource/inter-tight, @fontsource/black-han-sans, pretendard.

**Spec:** `docs/superpowers/specs/2026-12-08-christmas-tree-letters-design.md` (디자인 기준: 루트 `DESIGN.md`)

## Global Constraints

- 일정: 공개 2026-12-20. 편지 작성 마감 `2026-12-25 00:00:00+09` 미만(=12/24 23:59:59 KST까지). 편지 열람 `2026-12-25 00:00:00+09` 이상. 모든 시간 판정은 DB `now()`로, 기준 시각은 `app_config` 테이블 값만 사용.
- 비용 0원: 유료 도메인·유료 플랜 금지. R2 접근은 반드시 Worker 경유(R2 공개 URL·r2.dev 사용 금지). 업로드 총량 상한 `app_config.max_uploads_total = 200000`.
- 의존성은 MIT / Apache-2.0 / BSD-2-Clause / BSD-3-Clause / ISC / 0BSD / OFL-1.1 / CC0-1.0 만. `npm run check:licenses`가 항상 통과해야 한다. 그림판·공유·이미지 합성은 브라우저 내장 API로(라이브러리 추가 금지).
- SQL은 함수 인자로만 값을 받는다. 동적 SQL(`execute format(...)` 포함) 금지. 클라이언트는 supabase-js `.rpc()` 만 사용(`.from()` 금지).
- 모든 테이블 RLS ON, 정책 없음. 함수는 `security definer set search_path = ''`, `public`/`anon` 실행 권한 회수 후 필요한 역할에만 grant.
- 편지 본문을 반환하는 함수는 `get_my_letters`(트리 주인, 열람 시각 이후)와 `get_sent_letters`(보낸 본인) 두 개뿐. 관리자 함수는 본문을 절대 반환하지 않는다.
- 이메일은 `admin_list_reports` 외 어떤 함수도 반환하지 않는다.
- 트리 키: 22자 `^[A-Za-z0-9_-]{22}$` (16바이트 랜덤, url-safe base64, 패딩 제거). 업로드 이미지 키: `^u_[A-Za-z0-9_-]{22}$`. 완성 장식 키: `^preset-0[1-8]$`.
- 길이: 이름 1–20자, 편지 1–1000자, 신고 사유 1–200자(모두 코드포인트 기준 — Postgres `char_length`, JS `[...s].length`).
- 한도: 같은 트리에 보낸 사람당 장식 2개, 보낸 사람당 하루 30개, 트리당 100개, 사용자당 업로드 하루 20개, 키 조회 실패 IP당 1분 10회.
- 이미지: WebP ≤ 40,000바이트 또는 PNG ≤ 100,000바이트(Safari가 WebP 인코딩을 못 할 때), 가로·세로 ≤ 256px. 응답 헤더 `Cache-Control: public, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff`.
- 예약 이름(대소문자·앞뒤 공백 무시): `admin`, `administrator`, `관리자`, `운영자`.
- 비밀번호 최소 8자. 이메일 인증은 6자리 코드(OTP) 입력 방식.
- 보관: 2027-01-31 일괄 삭제(Task 20 런북).
- 고지 문구(그대로): 편지 쓰기 화면 — "편지는 12월 25일부터 트리 주인만 볼 수 있으며, 운영자는 열람하지 않습니다. 보낸 편지는 '내가 보낸 편지'에서 본인도 볼 수 있습니다."
- 한국어 UI만. 한글 제목은 Black Han Sans, 한글 본문은 Pretendard, 영문 대형 타이포는 Bayon, 영문 UI는 Inter Tight(Bayon·Inter Tight에는 한글 글리프가 없음). 색·간격·모션은 `DESIGN.md` 토큰.
- 모바일 우선(390×844 기준), 인스타 인앱 브라우저 동작 필수. 터치 대상 ≥ 44px. `prefers-reduced-motion`이면 눈·애니메이션 끔.

### UI 태스크 공통 절차 (사용자 지정, 각 UI 태스크에서 순서대로 수행하고 단계마다 한 줄 보고)

1. **DESIGN.md 확인** — 그 화면에 쓸 색·글꼴·간격 토큰을 확인.
2. **image-to-code** — Skill `image-to-code`로 그 화면의 모바일(9:16) 참고 시안을 Higgsfield로 생성(배경 `assets/bg-winter-mobile.webp`를 레퍼런스로), 분석 결과를 `design/screens/<screen>.md`에 기록, 시안은 `design/screens/<screen>.png`.
3. **design-taste-frontend** — Skill `design-taste-frontend` 기준으로 구현.
4. **agent-browser** — Skill `agent-browser`로 `npm run dev` 화면을 390×844와 1440×900에서 캡처(`design/screens/<screen>-impl-*.png`), 시안과 어긋난 곳 수정.
5. **web-design-guidelines** — Skill `web-design-guidelines`로 검사, 지적 사항 수정.

## Review Focus

1. **인스타 인앱 브라우저에서 가입 → 메일 앱으로 이동 → 돌아와 코드 입력**: 보던 트리로 돌아가야 한다. 돌아갈 경로는 URL `?next=`와 `sessionStorage` 양쪽에 보존 (Task 9 `redirect.test.ts`, Task 10 agent-browser 확인).
2. **사용자 기기 시계·시간대가 틀림**: 카운트다운과 "열림" 판정은 서버가 준 `server_now`, `letters_open_at` 기준 (Task 9 `countdown.test.ts`).
3. **보내기 버튼 연타·네트워크 재시도로 장식 중복**: 같은 `image_key`는 한 번만 쓰이고, 버튼은 요청 중 비활성 (Task 4 pgTAP `image_key_reuse`, Task 14 단계).
4. **아이폰 사진(HEIC, 수십 MB)·가로로 긴 사진**: 브라우저가 못 여는 파일은 한국어 안내, 큰 사진은 합성 전 축소 (Task 15 `photo.test.ts`).
5. **편지·이름에 이모지, 줄바꿈, 공백 없는 긴 문자열, `<b>태그</b>` 같은 텍스트**: 글자 수는 코드포인트 기준으로 DB와 일치, 화면엔 문자 그대로·줄바꿈 유지·넘침 없음 (Task 9 `text.test.ts`, Task 17 단계).

---

## File Structure

```
package.json                 # npm workspaces: web, worker; scripts: test, check:licenses
scripts/check-licenses.mjs   # 허용 라이선스 외 발견 시 exit 1
supabase/
  config.toml                # supabase init 결과 + auth 설정(OTP 6자리, 비번 8자, 이메일 확인 ON)
  migrations/
    20261209000001_schema.sql        # 테이블, RLS, app_config, 프로필 트리거, 공용 헬퍼
    20261209000002_trees.sql         # create_tree, update_tree, get_my_tree, get_tree_by_key
    20261209000003_decorations.sql   # claim_upload, send_decoration
    20261209000004_letters.sql       # get_my_letters, get_sent_letters
    20261209000005_moderation.sql    # report/delete/admin/delete_my_account
  templates/confirmation.html, recovery.html   # {{ .Token }} 6자리 코드 메일
  tests/*.test.sql           # pgTAP (supabase test db)
worker/
  wrangler.toml, src/index.ts (Hono app), src/image-info.ts, src/rpc.ts
  test/*.test.ts
web/
  index.html, vite.config.ts, .env.example
  public/ornaments/preset-01..08.webp, public/trees/<shape>-ink.webp, <shape>-mask.webp, public/mailbox.webp
  src/main.tsx, src/App.tsx (routes)
  src/styles/tokens.css, src/styles/global.css
  src/lib/{config,supabase,api,keys,errors,text,images,stage,countdown,redirect,compose,frames,photo,share}.ts
  src/components/{SnowCanvas,Background,TreeView,Ornament,Menu,Modal}.tsx
  src/pages/{Auth,Verify,Reset,Setup,MyTree,VisitTree,Decorate,Sent,Admin,Privacy}.tsx
  src/**/*.test.ts
design/screens/              # 화면별 시안·분석·구현 캡처
docs/runbook.md              # 배포·설정·2027-01-31 삭제 절차
```

---

### Task 0: 계정·인프라 준비 (사용자 + 빌더)

**Files:** Create `docs/runbook.md`

- [ ] **Step 1:** 사용자에게 요청(한 메시지): Supabase 계정·프로젝트 생성(리전 Northeast Asia (Seoul)), Cloudflare 계정 + R2 카드 등록 + 결제 알림 ON, 전용 Gmail 계정 생성 + 2단계 인증 + 앱 비밀번호 발급. 받은 값(Supabase URL/anon key/DB 비밀번호, Cloudflare account id, Gmail 주소/앱 비밀번호)은 대화가 아니라 사용자 PC의 `.env.local`/`wrangler secret`/Supabase 대시보드에 사용자가 직접 입력하도록 안내.
- [ ] **Step 2:** R2 버킷 `tree-ornaments` 생성 가능 여부 확인: `npx wrangler r2 bucket create tree-ornaments` → 성공 메시지. 실패 시 즉시 사용자에게 보고(계획 C 성립 여부).
- [ ] **Step 3:** Supabase 대시보드 Auth 설정을 runbook에 기록하고 사용자와 함께 적용: Confirm email ON, Email OTP length 6, OTP expiry 3600s, Min password length 8, Custom SMTP = `smtp.gmail.com:465`, 보내는 이름 "크리스마스 트리 편지", 메일 템플릿(Task 2의 `supabase/templates/*.html` 내용 붙여넣기).
- [ ] **Step 4:** Commit `docs/runbook.md` — `chore: add infra runbook`

### Task 1: 저장소 골격 + 라이선스 검사

**Files:** Create `package.json`, `scripts/check-licenses.mjs`, `web/*`(Vite react-ts 템플릿), `worker/*`(Hono Workers 템플릿), `supabase/config.toml`(`npx supabase init`), `.gitignore`(`.env*`, `node_modules`, `output/`, `.claude/`, `skills-lock.json` 은 기존 상태 유지 — 추가만)

**Interfaces:** Produces: 루트 스크립트 `npm test`(web·worker vitest), `npm run test:db`(`supabase test db`), `npm run check:licenses`.

- [ ] **Step 1:** `scripts/check-licenses.mjs` — `node_modules/**/package.json`의 `license` 필드를 모아 허용 목록(Global Constraints) 밖이면 패키지명과 라이선스를 출력하고 exit 1. 워크스페이스 자체 패키지(`private: true`)는 제외. `(MIT OR Apache-2.0)` 같은 OR 식은 하나라도 허용이면 통과.
- [ ] **Step 2:** 의존성 설치: web — react, react-dom, react-router, @supabase/supabase-js, @fontsource/bayon, @fontsource/inter-tight, @fontsource/black-han-sans, pretendard / dev: vite, @vitejs/plugin-react, typescript, vitest, jsdom. worker — hono / dev: wrangler, vitest, typescript.
- [ ] **Step 3:** Run `npm run check:licenses` → Expected: `OK: N packages, all allowed`. 실패 패키지가 있으면 대체 패키지를 찾고 사용자에게 보고.
- [ ] **Step 4:** Run `npm test` → Expected: 템플릿 기본 테스트(또는 `--passWithNoTests`) PASS. `npx supabase start` → 로컬 스택 기동.
- [ ] **Step 5:** Commit — `chore: scaffold web, worker, supabase workspaces`

### Task 2: DB 스키마 · RLS · 설정 · 프로필

**Files:** Create `supabase/migrations/20261209000001_schema.sql`, `supabase/templates/confirmation.html`, `supabase/templates/recovery.html`, `supabase/tests/schema.test.sql`; Modify `supabase/config.toml`(로컬 auth: `enable_confirmations = true`, `otp_length = 6`, `minimum_password_length = 8`, 템플릿 경로)

**Interfaces:**
- Produces 테이블: `app_config(id bool PK default true check(id), letters_open_at timestamptz, write_close_at timestamptz, admin_email text, max_uploads_total int)` 시드 `('2026-12-25 00:00:00+09','2026-12-25 00:00:00+09',null,200000)`; `profiles(user_id uuid PK → auth.users on delete cascade, display_name text, is_banned bool default false, created_at)`; `trees(id uuid PK, owner_id uuid unique → profiles cascade, share_key text unique, shape text in ('classic','round','slim'), color text in ('red','green','ice','ink','gold'), created_at)`; `uploads(image_key text PK, user_id uuid → profiles set null, used bool default false, created_at)`; `decorations(id uuid PK, tree_id → trees cascade, sender_id → profiles set null, kind in ('preset','frame','drawn'), image_key text, x real 0..1, y real 0..1, hidden bool default false, created_at)`; `letters(id uuid PK, decoration_id uuid unique → decorations cascade, sender_id → profiles set null, sender_display_name text 1..20, body text 1..1000, created_at)`; `reports(id uuid PK, decoration_id → decorations cascade, reporter_id → profiles set null, reason text 1..200, resolved bool default false, created_at)`; `sender_records(decoration_id uuid PK, sender_id uuid, sender_email text not null, created_at)` — FK 없음(탈퇴·삭제와 무관하게 보관); `lookup_failures(ip text, created_at)`.
- Produces 함수: `public.is_reserved_name(p_name text) returns boolean`, `public.is_admin() returns boolean`(호출자 이메일 = `app_config.admin_email` 그리고 `email_confirmed_at` not null), `public.new_share_key() returns text`, 트리거 `on_auth_user_created` → `profiles` 행 생성(`raw_user_meta_data->>'display_name'`; 예약어·길이 위반 시 예외 → 가입 실패).
- 오류 규약: `raise exception '<code>'`. 이후 태스크 공통 코드: `not_authenticated, not_verified, banned, bad_input, not_found, rate_limited, own_tree, closed, not_open, tree_full, per_tree_limit, daily_limit, upload_limit, storage_full, shape_locked, already_exists, forbidden, bad_image`.

- [ ] **Step 1: 실패하는 pgTAP 작성** `supabase/tests/schema.test.sql`:
  - `rls_on_all`: 위 9개 테이블 모두 `relrowsecurity = true`.
  - `anon_cannot_select`: `set role anon; select count(*) from public.letters` → `throws_ok`(권한 오류) 또는 0행 — 직접 접근 불가.
  - `profile_created_on_signup`: `auth.users` 삽입(raw_user_meta_data `{"display_name":"눈사람"}`) → `profiles.display_name = '눈사람'`.
  - `reserved_name_rejected`: `' Admin '`, `'관리자'`로 삽입 → `throws_ok`.
  - `share_key_format`: `new_share_key() ~ '^[A-Za-z0-9_-]{22}$'` 100회 모두 참, 중복 없음.
  - `is_admin`: `app_config.admin_email = 'a@x.com'`이고 해당 사용자 JWT(`request.jwt.claims` 설정)면 true, 다른 사용자 false, `admin_email` null이면 false.
- [ ] **Step 2:** Run `npm run test:db` → FAIL(테이블 없음).
- [ ] **Step 3:** 마이그레이션 작성. `new_share_key`: `translate(rtrim(encode(extensions.gen_random_bytes(16),'base64'),'='),'+/','-_')`. 모든 `public` 함수에 `revoke execute ... from public, anon`. 메일 템플릿 두 개는 `{{ .Token }}`을 크게 보여주는 한국어 본문("인증 코드: 123456, 1시간 안에 입력해 주세요"), 링크 없음.
- [ ] **Step 4:** Run `npm run test:db` → PASS.
- [ ] **Step 5:** Commit — `feat(db): schema, RLS, config, profile trigger`

### Task 3: 트리 RPC

**Files:** Create `supabase/migrations/20261209000002_trees.sql`, `supabase/tests/trees.test.sql`

**Interfaces:**
- Consumes: Task 2 테이블·헬퍼.
- Produces (authenticated에 grant; `get_tree_by_key`만 anon에도):
  - `create_tree(p_shape text, p_color text) returns text` — share_key 반환. 이미 있으면 `already_exists`.
  - `update_tree(p_shape text, p_color text) returns void` — 장식이 1개라도 있고 shape가 바뀌면 `shape_locked`.
  - `get_my_tree() returns jsonb` — 트리 없으면 `null`. `{share_key, shape, color, owner_name, count, shape_locked, letters_open_at, write_close_at, server_now, decorations:[{id,image_key,kind,x,y}]}` (hidden 제외, created_at 순).
  - `get_tree_by_key(p_key text) returns jsonb` — `{shape, color, owner_name, count, is_mine, my_sent_count, closed, server_now, decorations:[{id,image_key,x,y}]}`. 형식 위반 `bad_input`(실패 기록), 없음 `not_found`(실패 기록), 호출 IP의 최근 1분 실패 ≥ 10이면 `rate_limited`. IP = `current_setting('request.headers', true)::json->>'x-forwarded-for'`의 첫 값(없으면 `'unknown'`).

- [ ] **Step 1: 실패하는 pgTAP** `trees.test.sql`:
  - `create_returns_key`, `create_twice_already_exists`.
  - `color_change_ok_after_decoration`, `shape_change_locked_after_decoration`(장식 1개 직접 삽입 후 `shape_locked`).
  - `visitor_sees_no_email_no_letters`: `get_tree_by_key` 결과 jsonb를 텍스트로 바꿔 이메일 주소·편지 본문 문자열이 포함되지 않음.
  - `hidden_excluded`.
  - `bad_key_rejected`: `'abc'`, `'x'' or 1=1 --aaaaaaaaaa'` → `bad_input`.
  - `rate_limited_after_10`: 같은 x-forwarded-for로 존재하지 않는 키 10회 후 11번째 `rate_limited`.
  - `is_mine_and_my_sent_count`.
  - `closed_flag`: `app_config.write_close_at`을 과거로 바꾸면 `closed = true`.
- [ ] **Step 2:** `npm run test:db` → FAIL.
- [ ] **Step 3:** 함수 구현.
- [ ] **Step 4:** `npm run test:db` → PASS.
- [ ] **Step 5:** Commit — `feat(db): tree RPCs`

### Task 4: 업로드 기록 · 장식 보내기

**Files:** Create `supabase/migrations/20261209000003_decorations.sql`, `supabase/tests/decorations.test.sql`

**Interfaces:**
- Produces:
  - `claim_upload(p_image_key text) returns void` — 키 형식 `^u_[A-Za-z0-9_-]{22}$`, 로그인·인증·정지 확인, 본인 오늘(KST 기준 날짜) 업로드 < 20 아니면 `upload_limit`, 전체 uploads < `max_uploads_total` 아니면 `storage_full`.
  - `send_decoration(p_key text, p_kind text, p_image_key text, p_x real, p_y real, p_display_name text, p_body text) returns uuid` — 검사 순서: 로그인 → 이메일 인증 → 정지 → 키 형식/트리 존재 → 자기 트리 `own_tree` → `now() >= write_close_at`이면 `closed` → 입력 길이·예약 이름·x,y 범위·kind/키 일치(`preset`은 `^preset-0[1-8]$`, 그 외는 본인 미사용 upload) `bad_input` → 트리 장식 ≥ 100 `tree_full` → 이 트리에 내가 보낸 수 ≥ 2 `per_tree_limit` → 최근 24시간 내 보낸 수 ≥ 30 `daily_limit`. 통과 시 decorations·letters·sender_records(호출자 auth.users.email) 삽입, upload `used = true`. 트리 행을 `for update`로 잠가 100개 경합 방지.

- [ ] **Step 1: 실패하는 pgTAP** `decorations.test.sql` — 위 각 오류 코드마다 1개씩, 그리고:
  - `happy_path_preset`, `happy_path_upload`(claim 후 send).
  - `image_key_reuse`: 같은 upload 키로 두 번째 send → `bad_input`.
  - `other_users_upload_rejected`.
  - `deadline_boundary`: `write_close_at = now() + interval '1 second'` 통과, `now()`와 같으면 `closed`.
  - `sender_record_has_email`: sender_records.sender_email = 보낸 사람 이메일.
  - `emoji_length`: 이모지 1000개 본문 통과, 1001개 `bad_input`.
- [ ] **Step 2:** FAIL 확인. **Step 3:** 구현. **Step 4:** PASS 확인.
- [ ] **Step 5:** Commit — `feat(db): uploads and send_decoration`

### Task 5: 편지 RPC

**Files:** Create `supabase/migrations/20261209000004_letters.sql`, `supabase/tests/letters.test.sql`

**Interfaces:**
- Produces:
  - `get_my_letters() returns table(decoration_id uuid, sender_display_name text, body text, created_at timestamptz)` — `now() < letters_open_at`이면 `not_open`. 내 트리의 hidden 아닌 장식만.
  - `get_sent_letters() returns table(decoration_id uuid, image_key text, recipient_name text, body text, created_at timestamptz)` — `sender_id = auth.uid()`만, 최신순. 받는 트리 키·이메일 미포함.

- [ ] **Step 1: 실패하는 pgTAP:** `owner_before_open_not_open`, `owner_after_open_reads`(open_at 과거로), `visitor_cannot_read`(다른 사용자는 0행 — 남의 트리 편지 안 나옴), `sender_sees_own_sent`, `sender_cannot_see_others_sent`, `admin_cannot_read_bodies`(관리자 계정으로 `get_my_letters`는 관리자 자기 트리 것만).
- [ ] **Step 2–4:** FAIL → 구현 → PASS.
- [ ] **Step 5:** Commit — `feat(db): letter RPCs with Dec 25 gate`

### Task 6: 신고 · 삭제 · 관리자 · 탈퇴 RPC

**Files:** Create `supabase/migrations/20261209000005_moderation.sql`, `supabase/tests/moderation.test.sql`

**Interfaces:**
- Produces:
  - `report_decoration(p_decoration_id uuid, p_reason text) returns void` — 트리 주인만(`forbidden`), 신고 행 삽입 + 장식 `hidden = true`.
  - `delete_decoration(p_decoration_id uuid) returns text` — 트리 주인만, 행 삭제(편지 cascade, sender_records 유지), 업로드 키면 반환·preset이면 null.
  - `admin_list_reports() returns table(report_id uuid, decoration_id uuid, image_key text, reason text, reported_at timestamptz, sender_id uuid, sender_email text, resolved boolean)` — 관리자 아니면 `forbidden`. **본문 컬럼 없음.**
  - `admin_remove_decoration(p_decoration_id uuid) returns text` — hidden 유지, 관련 신고 resolved, image_key 반환(Worker가 R2 삭제), 행의 image_key는 `'removed'`로.
  - `admin_restore_decoration(p_decoration_id uuid) returns void` — hidden 해제, 신고 resolved.
  - `admin_ban_user(p_user_id uuid) returns void`.
  - `delete_my_account() returns text[]` — 내 트리의 업로드 이미지 키 배열 반환 후 `delete from auth.users where id = auth.uid()`(cascade). 내가 보낸 letters/decorations는 sender_id null로 남음.

- [ ] **Step 1: 실패하는 pgTAP:** `report_hides`, `non_owner_report_forbidden`, `delete_keeps_sender_record`, `admin_list_has_email_no_body`(결과 컬럼명 목록에 `body` 없음 — `columns_are` 대신 `has_column`의 역으로 함수 결과 타입 검사: `pg_get_function_result` 문자열에 'body' 미포함), `non_admin_forbidden`(각 admin_* 함수), `ban_blocks_send`, `account_delete_cascades`(내 트리·받은 편지 사라짐, 내가 보낸 편지는 남고 sender_id null, sender_records 남음).
- [ ] **Step 2–4:** FAIL → 구현 → PASS.
- [ ] **Step 5:** Commit — `feat(db): moderation, admin, account deletion`

### Task 7: 이미지 Worker

**Files:** Create `worker/src/index.ts`, `worker/src/image-info.ts`, `worker/src/rpc.ts`, `worker/test/image-info.test.ts`, `worker/test/routes.test.ts`; Modify `worker/wrangler.toml`(R2 binding `BUCKET` = `tree-ornaments`, vars `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ALLOWED_ORIGIN`)

**Interfaces:**
- Consumes: Task 4 `claim_upload`, Task 6 `delete_decoration`, `admin_remove_decoration`, `delete_my_account`.
- Produces (HTTP):
  - `POST /upload` (Bearer 토큰, body = 이미지 바이트, `Content-Type: image/webp|image/png`) → `201 {"image_key":"u_..."}`; 오류 `400 bad_image`, `401`, `429 upload_limit`, `507 storage_full`.
  - `GET /img/:key` → 200 이미지(헤더는 Global Constraints) / 404.
  - `POST /decorations/:id/delete`, `POST /admin/decorations/:id/remove`, `POST /account/delete` (Bearer) → `204`; RPC 오류는 `{"error":"<code>"}` + 403/400.
- `imageInfo(bytes: Uint8Array): { type: 'webp' | 'png'; width: number; height: number } | null` — PNG(시그니처 + IHDR), WebP(RIFF/WEBP + VP8 / VP8L / VP8X 헤더) 파싱.
- `callRpc(env, token: string, fn: string, args: object): Promise<{ ok: true; data: unknown } | { ok: false; status: number; code: string }>` — `fetch(SUPABASE_URL + '/rest/v1/rpc/' + fn)` with `apikey` + `Authorization: Bearer <token>`; 오류 메시지에서 코드 추출.

- [ ] **Step 1: 실패하는 테스트** `image-info.test.ts`: 바이트로 직접 만든 1×1 PNG, 256×256 VP8L/VP8X 헤더 → 정확한 크기; 257px → 그대로 257 반환(판단은 라우트에서); GIF/JPEG/임의 바이트 → null.
- [ ] **Step 2: 실패하는 테스트** `routes.test.ts`(Hono `app.request`, R2는 Map 기반 가짜 객체, `fetch`는 vi.stubGlobal): `upload_ok`(claim 호출 후 R2 put, 키 형식), `upload_too_big`(WebP 40,001B → 400), `upload_png_100k_ok`, `upload_dim_257_rejected`, `upload_without_token_401`, `upload_claim_limit_429`, `img_headers`(nosniff·immutable·Content-Type), `img_bad_key_404`(`../x`), `delete_calls_rpc_then_r2`, `cors_only_allowed_origin`.
- [ ] **Step 3:** Run `npm test -w worker` → FAIL. **Step 4:** 구현(키 생성: `crypto.getRandomValues(16)` → url-safe base64 22자 + `u_` 접두). **Step 5:** PASS.
- [ ] **Step 6:** Commit — `feat(worker): image upload/serve/delete via R2`

### Task 8: 그림 재료 (트리 · 완성 장식 · 우편함)

**Files:** Create `web/public/trees/{classic,round,slim}-ink.webp`, `web/public/trees/{classic,round,slim}-mask.webp`, `web/public/ornaments/preset-01..08.webp`, `web/public/mailbox.webp`, `design/assets-prompts.md`

- [ ] **Step 1:** Higgsfield(`gpt_image_2_6`, 무료 생성분 우선, 스타일 레퍼런스 = 배경 job `9115d9d2-39c6-409b-afa6-c0771cc7d8c2`)로 생성: 트리 3종(정면, 손그림 잉크 외곽선, 흰 채움, 단색 크로마 배경), 오너먼트 8종(빨강 한 색 + 잉크, 별·종·지팡이·양말·리스·눈사람·선물·방울), 우편함 1종. 프롬프트는 `design/assets-prompts.md`에 기록.
- [ ] **Step 2:** Python(Pillow, 스크래치패드 스크립트)으로 배경 제거·정사각 트림. 트리는 `-ink`(선만, 투명)와 `-mask`(실루엣 알파)로 분리 — 색은 CSS `mask-image` + `background-color`로 입힌다. 트리 1200px 높이, 오너먼트 256px, WebP.
- [ ] **Step 3:** 확인: 각 파일 `python -c` 로 알파 채널 존재·크기 출력, 오너먼트 ≤ 40KB. Read 도구로 눈으로 확인.
- [ ] **Step 4:** Commit — `feat(assets): tree, ornament, mailbox art`

### Task 9: 웹 기반 (설정 · 공용 로직 · 배경 · 눈)

**Files:** Create `web/src/lib/{config,supabase,api,keys,errors,text,images,stage,countdown,redirect}.ts` + 각 `.test.ts`, `web/src/styles/{tokens,global}.css`, `web/src/components/{SnowCanvas,Background}.tsx`, `web/src/App.tsx`, `web/.env.example`

**Interfaces:**
- Consumes: Task 3–7 RPC/HTTP.
- Produces:
  - `keys.ts`: `isValidShareKey(s: string): boolean`, `extractShareKey(input: string): string | null` (전체 URL `.../t/<key>` 또는 키만).
  - `errors.ts`: `messageFor(code: string): string` — 모든 오류 코드의 한국어 문구, 모르는 코드는 "잠시 후 다시 시도해 주세요".
  - `text.ts`: `charCount(s: string): number`(코드포인트).
  - `images.ts`: `imageUrl(key: string): string` — `preset-0N` → `/ornaments/preset-0N.webp`, `u_...` → `${WORKER_URL}/img/${key}`, `removed` → `/ornaments/preset-01.webp`.
  - `stage.ts`: `treeStage(count: number): 1 | 2 | 3 | 4` (0–10/11–30/31–60/61+), `stageScale(stage): number` (1, 1.35, 1.7, 2.1).
  - `countdown.ts`: `remainingMs(serverNow: string, fetchedAtLocal: number, target: string, nowLocal: number): number` — 서버 시각 기준 오프셋 보정.
  - `redirect.ts`: `rememberNext(path: string): void`, `consumeNext(): string` (기본 `/me`; `/`로 시작하는 내부 경로만 허용).
  - `api.ts`: RPC별 타입드 함수 `getMyTree()`, `getTreeByKey(key)`, `createTree(shape,color)`, `updateTree(shape,color)`, `sendDecoration(args)`, `getMyLetters()`, `getSentLetters()`, `reportDecoration(id, reason)`, `adminListReports()`, `adminRestore(id)`, `adminBan(userId)` + Worker 함수 `uploadImage(blob): Promise<string>`, `deleteDecoration(id)`, `adminRemove(id)`, `deleteAccount()`. 실패는 `ApiError { code: string }` throw.
  - `SnowCanvas`: 고정 전체화면 캔버스, `pointer-events: none`, 데스크톱 120 / 모바일(≤767px) 60 송이, reduced-motion이면 렌더 안 함, 탭 비활성 시 정지.
  - `Background`: ≤767px `bg-winter-mobile.webp`, 그 외 `bg-winter-desktop.webp`(`assets/`에서 `web/public/bg/`로 복사), `background-position: center bottom; background-size: cover`.
  - `tokens.css`: DESIGN.md 토큰을 CSS 변수로(`--c-primary:#E33529` 등) + 글꼴 스택.

- [ ] **Step 1: 실패하는 테스트:**
  - `keys.test.ts`: 22자 유효 키 true; 21/23자, `'`·공백·한글 포함 false; `https://x.pages.dev/t/<key>`·`<key>` 추출, 다른 경로 null.
  - `text.test.ts`: `charCount('😀'.repeat(1000)) === 1000`, `charCount('가\n나') === 3`.
  - `stage.test.ts`: 0→1, 10→1, 11→2, 30→2, 31→3, 60→3, 61→4, 100→4.
  - `countdown.test.ts`: 로컬 시계가 서버보다 3시간 빠를 때도 남은 시간이 서버 기준과 같음; 지난 경우 0.
  - `redirect.test.ts`: `rememberNext('/t/abc')` 후 `consumeNext() === '/t/abc'`, 두 번째 호출은 `/me`; `https://evil.com`·`//evil.com` 거부.
  - `errors.test.ts`: Task 2 오류 코드 전부에 빈 문자열 아닌 문구.
  - `images.test.ts`: 세 종류 키 매핑.
- [ ] **Step 2:** `npm test -w web` → FAIL. **Step 3:** 구현. **Step 4:** PASS.
- [ ] **Step 5:** 라우트 골격(`/`, `/verify`, `/reset`, `/setup`, `/me`, `/t/:key`, `/t/:key/decorate`, `/sent`, `/admin`, `/privacy`) + 로그인 필요 라우트 가드(미로그인 시 `rememberNext` 후 `/`).
- [ ] **Step 6:** Commit — `feat(web): foundation, shared logic, background and snow`

### Task 10: 화면 — 가입 · 로그인 · 코드 인증 · 비밀번호 재설정

**Files:** Create `web/src/pages/{Auth,Verify,Reset}.tsx`

**Interfaces:** Consumes `supabase.auth.signUp({email,password,options:{data:{display_name}}})`, `verifyOtp({email, token, type:'signup'|'recovery'})`, `signInWithPassword`, `resetPasswordForEmail`, `updateUser({password})`; Task 9 `redirect`, `errors`.

- [ ] **Step 1–5:** UI 태스크 공통 절차. 시안 내용: 첫 화면 큰 한글 제목(Black Han Sans, 빨강) + 설산 배경 + 가입/로그인 전환, 입력칸(이름·이메일·비밀번호), 체크 2개("만 14세 이상입니다", "개인정보 수집·이용에 동의합니다 — 이메일·이름, 로그인과 편지 작성자 확인용, 2027년 1월 31일 삭제" + 처리방침 링크), 코드 입력 6칸.
- [ ] **Step 6:** 동작 규칙: 클라이언트에서 이름 1–20자·예약어·비밀번호 8자 사전 검사; 가입 후 `/verify?email=..&next=..`; 인증 성공 → 트리 없으면 `/setup`, 있으면 `consumeNext()`; 메일 발송 실패(429/SMTP 오류) → "오늘 가입이 몰려 메일이 늦어지고 있어요. 잠시 후 다시 시도해 주세요."; 코드 재전송 60초 쿨다운.
- [ ] **Step 7:** agent-browser로 로컬 Supabase(Inbucket `http://127.0.0.1:54324`에서 코드 확인)를 써서 가입 → `/t/<다른 키>`에서 시작한 경우 인증 후 그 트리로 돌아오는지 확인(Review Focus 1). 모바일 UA는 인스타 인앱 UA 문자열 사용.
- [ ] **Step 8:** Commit — `feat(web): auth screens with OTP verification`

### Task 11: TreeView 컴포넌트 + 화면 — 트리 고르기

**Files:** Create `web/src/components/{TreeView,Ornament}.tsx`, `web/src/components/TreeView.test.tsx`, `web/src/pages/Setup.tsx`

**Interfaces:**
- Consumes `createTree`, `updateTree`, `getMyTree`.
- Produces `TreeView` props: `{ shape: Shape; color: Color; decorations: {id:string; image_key:string; x:number; y:number}[]; onOrnamentTap?: (id: string) => void; placing?: { image_key: string; onPlace: (x:number, y:number) => void } }`. 트리 박스 기준 0–1 좌표, `stageScale(treeStage(decorations.length))` 적용, 두 손가락 확대(1–3배)·한 손가락 이동(Pointer Events), 오너먼트 표시 크기 ≥ 44px(확대 반영), 배치 모드에서 마스크 알파 < 0.5 위치는 놓기 거부. `Ornament`는 이미지 로드 실패 시 `/ornaments/preset-01.webp`로 대체(Worker 한도 초과 대비, 스펙 §9).
- `type Shape = 'classic'|'round'|'slim'`, `type Color = 'red'|'green'|'ice'|'ink'|'gold'` (`web/src/lib/api.ts`에 export).

- [ ] **Step 1: 실패하는 테스트** `TreeView.test.tsx`(jsdom): 장식 좌표 (0.5, 0.5) → 오너먼트 `style.left/top`이 50%; 장식 61개면 `data-stage="4"`; `onOrnamentTap` 호출; 이미지 `error` 이벤트 후 `src`가 preset-01.
- [ ] **Step 2–3:** `npm test -w web` FAIL → 구현 → PASS.
- [ ] **Step 4–8:** UI 태스크 공통 절차(Setup 화면). 시안: 모양 3종 가로 선택, 색 5개 원형 스와치, 큰 미리보기(`TreeView`), "이 트리로 할게요" 버튼.
- [ ] **Step 9:** 이미 트리가 있으면 수정 모드(장식이 있으면 모양 선택 비활성 + "장식이 달려서 모양은 바꿀 수 없어요").
- [ ] **Step 10:** Commit — `feat(web): TreeView and tree picker`

### Task 12: 화면 — 내 트리(메인)

**Files:** Create `web/src/components/{Menu,Modal}.tsx`, `web/src/pages/MyTree.tsx`

**Interfaces:** Consumes Task 11 `TreeView`, Task 9 `countdown`, `keys`, `api`.

- [ ] **Step 1–5:** UI 태스크 공통 절차(MyTree 화면). 시안: 트리 중앙, 우편함(받은 수 + 25일 전 잠금·카운트다운 `countdown.ts`), 메뉴 버튼 → 바텀시트(남의 트리로 가기 입력칸, 내가 보낸 편지, 인스타 스토리, 내 트리 링크 복사, 트리 꾸미기 변경, 로그아웃, 회원 탈퇴는 하단 작게).
- [ ] **Step 6:** 동작: 링크 복사 = `${location.origin}/t/${share_key}` 클립보드 + "복사했어요"; 남의 트리 입력 → `extractShareKey` 실패 시 즉시 안내(서버 호출 안 함); 장식 탭 → 25일 전 "12월 25일에 열려요" 모달.
- [ ] **Step 7:** 휴대폰(390×844) agent-browser 실측으로 장식 30·60·100개(로컬 시드 스크립트 `supabase/seed-many.sql`)에서 누르기·겹침 확인 → 사용자에게 A안 유지/B안 전환 판단 자료(캡처) 보고.
- [ ] **Step 8:** Commit — `feat(web): my tree main screen`

### Task 13: 화면 — 남의 트리

**Files:** Create `web/src/pages/VisitTree.tsx`

- [ ] **Step 1–5:** UI 태스크 공통 절차. 시안: "<이름>님의 트리" 제목, 트리, 장식 수, 하단 고정 "장식 달기" 버튼(마감 후 "편지 접수가 끝났어요", 2개 다 보냈으면 "이 트리에는 2개까지 달 수 있어요").
- [ ] **Step 6:** 동작: 미로그인 방문자도 조회 가능; 장식 달기 → 미로그인이면 `rememberNext('/t/<key>/decorate')` 후 `/`; `is_mine`이면 `/me`로 이동; `not_found`/`rate_limited` 한국어 화면; 장식 탭은 아무 내용도 열지 않음.
- [ ] **Step 7:** Commit — `feat(web): visit tree page`

### Task 14: 화면 — 장식 고르기(완성 장식) · 편지 쓰기 · 배치 · 보내기 [MVP 완성]

**Files:** Create `web/src/pages/Decorate.tsx`(단계: 종류 → 편지 → 배치 → 완료)

**Interfaces:** Consumes `sendDecoration`, `TreeView placing` 모드, `charCount`.

- [ ] **Step 1–5:** UI 태스크 공통 절차. 시안 3장(종류 선택: 완성 장식 8종 그리드 + "틀 고르기"·"틀 그리기"(Task 15·16 전까지 숨김), 편지 쓰기: 이름·본문·남은 글자 수·고지 문구, 배치: 트리 위 끌어 놓기 + "여기에 달기").
- [ ] **Step 6:** 동작: 본문 1–1000자·이름 1–20자 클라이언트 검사(`charCount`); 보내기 버튼 요청 중 비활성(Review Focus 3); 성공 시 "장식을 달았어요! 12월 25일에 <이름>님이 읽을 수 있어요" + 내 트리 만들기/보기 버튼; 서버 오류는 `messageFor`.
- [ ] **Step 7:** agent-browser로 두 계정 시나리오: A 트리 생성 → B가 링크로 방문 → 가입·인증 → 장식+편지 → A 화면에 장식 보임, 편지는 잠김.
- [ ] **Step 8:** Commit — `feat(web): preset decoration, letter, placement`

### Task 15: 장식 틀 고르기 + 사진 넣기

**Files:** Create `web/src/lib/{frames,compose,photo}.ts` + 테스트, Modify `web/src/pages/Decorate.tsx`

**Interfaces:**
- `frames.ts`: `FRAMES: Record<'circle'|'star'|'heart'|'bell'|'sock', (size: number) => Path2D>`.
- `photo.ts`: `loadPhoto(file: File): Promise<ImageBitmap>` — `image/*` 외·디코드 실패 시 `ApiError('bad_photo')`("이 사진은 열 수 없어요. JPG나 PNG로 다시 골라 주세요"), 긴 변 > 1024px이면 1024로 축소(`createImageBitmap` resize 옵션).
- `compose.ts`: `encodeUnderLimit(canvas: HTMLCanvasElement): Promise<Blob>` — WebP q=0.9부터 0.1씩 내려 ≤ 40,000B, `toBlob`이 PNG를 돌려주면(WebP 미지원) PNG로 ≤ 100,000B, 안 되면 192px로 줄여 재시도, 그래도 초과면 `ApiError('bad_image')`. `pickQuality(sizes: number[], limit: number): number` 순수 함수로 분리해 테스트.

- [ ] **Step 1: 실패하는 테스트:** `compose.test.ts` — `pickQuality([52000, 45000, 39000], 40000)`이 세 번째 품질 인덱스; 모두 초과면 -1. `photo.test.ts` — `type: 'image/heic'` 디코드 실패 모킹 → `bad_photo`; 4000×3000 → 축소 옵션 `resizeWidth 1024` 전달. `frames.test.ts` — 5개 키 존재.
- [ ] **Step 2–4:** FAIL → 구현 → PASS.
- [ ] **Step 5–9:** UI 태스크 공통 절차(틀 선택·사진 맞추기 화면: 틀 5종, 사진 고르기, 틀 안에서 끌기/두 손가락 확대, 잉크 외곽선 미리보기).
- [ ] **Step 10:** 업로드는 보내기 직전에 `uploadImage` → `sendDecoration(kind:'frame')`.
- [ ] **Step 11:** Commit — `feat(web): frame ornaments with photo`

### Task 16: 틀 그리기 + 장식에 그림 그리기

**Files:** Create `web/src/lib/draw.ts` + 테스트, Modify `web/src/pages/Decorate.tsx`

**Interfaces:**
- `draw.ts`: `closePath(points: {x:number;y:number}[]): {x:number;y:number}[] | null` — 점 < 8개 또는 외곽 박스가 40×40 미만이면 null("조금 더 크게 그려 주세요"), 아니면 첫 점으로 닫은 배열; `simplify(points, tolerance=1.5)`(Ramer–Douglas–Peucker).
- 그림 도구: 펜 색 5개(DESIGN 팔레트 + 검정·흰색), 굵기 3단계, 지우개, 되돌리기(획 단위 스택, 최대 30).

- [ ] **Step 1: 실패하는 테스트** `draw.test.ts`: 점 5개 → null; 작은 원 → null; 큰 원 32점 → 마지막 점 = 첫 점; `simplify`가 직선 위 중간 점 제거.
- [ ] **Step 2–4:** FAIL → 구현 → PASS.
- [ ] **Step 5–9:** UI 태스크 공통 절차(틀 그리기 화면, 그림 그리기 화면).
- [ ] **Step 10:** Commit — `feat(web): draw frame and draw on ornament`

### Task 17: 편지 읽기 · 신고/삭제 · 내가 보낸 편지

**Files:** Modify `web/src/pages/MyTree.tsx`, Create `web/src/pages/Sent.tsx`

- [ ] **Step 1–5:** UI 태스크 공통 절차. 시안: 편지 카드 모달(보낸 이름, 본문, 날짜, "신고"·"지우기"), 보낸 편지 목록(장식 썸네일, 받는 사람, 본문 접기/펼치기).
- [ ] **Step 6:** 동작: 25일 이후 장식 탭 → `getMyLetters()` 1회 캐시 후 해당 편지 표시; 본문은 `white-space: pre-wrap; overflow-wrap: anywhere`, 텍스트 노드로만 렌더(Review Focus 5 — `<b>태그</b>`가 문자 그대로 보이는지 agent-browser로 확인); 지우기·신고는 확인 모달 후 `deleteDecoration`/`reportDecoration`; 25일 전에도 주인은 장식 지우기·신고 가능(편지 내용 없이).
- [ ] **Step 7:** Commit — `feat(web): read letters, report/delete, sent letters`

### Task 18: 인스타 스토리 공유

**Files:** Create `web/src/lib/share.ts` + 테스트, Modify `web/src/pages/MyTree.tsx`

**Interfaces:**
- `renderStory(tree: MyTree): Promise<Blob>` — 1080×1920 캔버스: 모바일 배경, 트리(색 마스크 + 잉크), 장식(이미지 `crossOrigin='anonymous'`, Worker CORS 허용), 하단 "<이름>님의 트리 · 장식 N개" + "12월 25일에 열려요". 링크·키 넣지 않음.
- `shareOrSave(blob: Blob): Promise<'shared'|'cancelled'|'downloaded'|'manual'>` — `navigator.canShare({files})` → share; 아니면 `<a download>`; 인앱 브라우저(UA에 `Instagram`)면 `'manual'` → 이미지 모달 "이미지를 길게 눌러 저장한 뒤 스토리에 올려 주세요" + 링크 복사 버튼.

- [ ] **Step 1: 실패하는 테스트** `share.test.ts`: canShare true → share 호출·`'shared'`; false → `'downloaded'`; Instagram UA → `'manual'`; share가 `AbortError`(사용자 취소) → 예외 없이 `'cancelled'`.
- [ ] **Step 2–4:** FAIL → 구현 → PASS.
- [ ] **Step 5–9:** UI 태스크 공통 절차(공유 이미지 자체가 디자인 대상: 시안 생성 → `renderStory` 결과 PNG를 agent-browser로 저장해 비교).
- [ ] **Step 10:** Commit — `feat(web): instagram story image`

### Task 19: 관리자 · 개인정보 처리방침 · 회원 탈퇴

**Files:** Create `web/src/pages/{Admin,Privacy}.tsx`, Modify `web/src/components/Menu.tsx`

- [ ] **Step 1–5:** UI 태스크 공통 절차(관리자 화면은 단순 목록, 처리방침은 읽기 문서).
- [ ] **Step 6:** Admin: `adminListReports()` → 이미지·사유·신고 시각·보낸 사람 이메일·상태, 버튼 "삭제"(`adminRemove`)·"복구"·"보낸 사람 정지"(`adminBan`). `forbidden`이면 "접근할 수 없어요". 메뉴에 관리자 링크는 `is_admin`일 때만 노출하지 않고, `/admin` 직접 접속만(노출 최소화).
- [ ] **Step 7:** Privacy 페이지 항목: 수집 항목(이메일·이름·비밀번호 해시), 목적(로그인, 편지 작성자 확인·법적 대응), 보관(2027-01-31 일괄 삭제, 탈퇴 시 내 트리·받은 편지 즉시 삭제, 보낸 편지와 이메일은 보관 기간까지 유지), 편지 열람 고지 문구(Global Constraints 그대로), 위탁(Supabase — 계정·DB, Cloudflare — 이미지, Google — 메일 발송), 만 14세 미만 가입 불가, 문의 이메일(관리자 이메일 — 배포 시 환경변수 `VITE_CONTACT_EMAIL`).
- [ ] **Step 8:** 탈퇴: 확인 모달(“내 트리와 받은 편지가 모두 지워지고 되돌릴 수 없어요”) → `deleteAccount()` → signOut → `/`.
- [ ] **Step 9:** Commit — `feat(web): admin, privacy policy, account deletion`

### Task 20: 배포 · 점검 · 운영 런북

**Files:** Modify `docs/runbook.md`, `worker/wrangler.toml`

- [ ] **Step 1:** `npx supabase link` → `npx supabase db push` → 원격에 마이그레이션 적용. SQL Editor에서 `update public.app_config set admin_email = '<사용자 관리자 이메일>'`(값은 사용자가 직접 입력, 저장소에 커밋 금지).
- [ ] **Step 2:** Worker: `npx wrangler secret`/vars 설정 후 `npx wrangler deploy` → `https://<name>.workers.dev/img/preset-x` 404 확인.
- [ ] **Step 3:** Pages: `npx wrangler pages deploy web/dist` (환경변수 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_WORKER_URL`, `VITE_CONTACT_EMAIL`). Worker `ALLOWED_ORIGIN`을 Pages 주소로.
- [ ] **Step 4:** 실서버 점검(agent-browser, 휴대폰 크기): Task 14 Step 7 시나리오 + 사진 장식 + 공유 이미지 + 관리자 신고 처리. `curl -I` 로 이미지 헤더 확인.
- [ ] **Step 5:** `npm run check:licenses` 최종 통과 + 라이선스 목록을 `docs/licenses.md`로 저장(글꼴 OFL 포함).
- [ ] **Step 6:** runbook에 기록: 25일 0시 확인 절차(실서버에서 `get_my_letters` 열림 확인), 한도 모니터링 위치(Supabase Usage, Cloudflare Workers/R2 Analytics), 한도 근접 시 조치, **2027-01-31 삭제 절차**(Supabase 프로젝트 삭제 또는 `truncate` + `auth.users` 삭제, `npx wrangler r2 object` 일괄 삭제 후 버킷 삭제, Pages·Worker 삭제).
- [ ] **Step 7:** Commit — `chore: deploy config and runbook`

---

## 일정 매핑 (스펙 §11)

| 날짜 | 태스크 |
|---|---|
| 12/9 | 0, 1, 2, **8** (Higgsfield 무료 생성분 2026-12-10 01:37 UTC = 10:37 KST 만료 전), 3 |
| 12/10 | 4, 5, 6, 7 |
| 12/11 | 9, 10, 11 |
| 12/12–13 | 12, 13, 14 (MVP) |
| 12/14–15 | 15, 17 |
| 12/16–17 | 16 |
| 12/18 | 18, 19 |
| 12/19 | 20 (배포·점검) |
| 12/20 | 공개 |

밀리면 Task 16을 공개 후로 미룬다(스펙 §11).
