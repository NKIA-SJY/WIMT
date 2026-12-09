# 인프라 런북

비밀 값(키, 비밀번호)은 대화·저장소에 넣지 않는다. 사용자 PC의 `.env.local`, `wrangler secret put`, Supabase 대시보드에 직접 입력한다.

## 1. 계정 준비 (사용자)

- [ ] Supabase 계정 + 프로젝트 생성 (리전: Northeast Asia (Seoul)). 기록: Project URL, anon key, DB 비밀번호 -> `web/.env.local`
- [ ] Cloudflare 계정 생성, R2 활성화(카드 등록), 결제 알림 ON. 기록: Account ID
- [ ] 전용 Gmail 계정 생성 + 2단계 인증 + 앱 비밀번호 발급 (SMTP 용)

## 2. R2 버킷

- [ ] `npx wrangler login` (사용자가 직접)
- [ ] `npx wrangler r2 bucket create tree-ornaments` -> 성공 메시지 확인. 실패 시 즉시 보고(계획 C 성립 여부).
- [ ] R2 공개 URL / r2.dev 활성화 금지 (접근은 Worker 경유만)

## 3. Supabase 대시보드 Auth 설정 (Authentication)

- [x] Confirm email: ON
- [x] Email OTP length: 6
- [x] Email OTP expiry: 3600 (초)
- [x] Minimum password length: 8
- [x] Custom SMTP: Host `smtp.gmail.com`, Port `465`, 사용자 = Google Workspace 발신 전용 주소, 비밀번호 = 앱 비밀번호, 보내는 이름 "산타"
- [x] 메일 제목: 가입 인증 "[산타] 인증 코드", 비밀번호 재설정 "[산타] 비밀번호 재설정 코드"
- [x] Rate Limits: 메일 발송 80/시간
- [x] 메일 템플릿: Task 2의 `supabase/templates/*.html` 내용을 Auth > Email Templates에 붙여넣기

## 4. 시크릿 입력 (사용자)

- [ ] `web/.env.local`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- [ ] Worker: `npx wrangler secret put <NAME>` (이름은 Worker 태스크에서 확정)

## 5. 배포 (2026-12-09 첫 배포)

주소
- 앱: `https://wimt.nkia13542.workers.dev` (Cloudflare Workers 정적 자산, 설정 `web/wrangler.jsonc`, Worker 이름 `wimt`)
- 이미지 Worker: `https://tree-worker.nkia13542.workers.dev` (`worker/wrangler.toml`, R2 버킷 `tree-ornaments`)
- Supabase 프로젝트: "What's in your tree" (도쿄, ref `jdnweuctfbvovslzqgxg`)

다시 배포하는 순서 (저장소 루트에서, `npx supabase login`·`npx wrangler login` 된 PC)
1. DB: `npm run test:db` 통과 확인 → `npx supabase db push --remote --dry-run` 으로 적용될 마이그레이션 확인 → `npx supabase db push --remote`
2. 이미지 Worker (`worker/`): `npx wrangler deploy --var SUPABASE_URL:https://jdnweuctfbvovslzqgxg.supabase.co --var SUPABASE_ANON_KEY:<anon key> --var ALLOWED_ORIGIN:https://wimt.nkia13542.workers.dev`
   - `--var` 없이 배포하면 `wrangler.toml`의 로컬용 값으로 덮어써져 업로드가 깨진다.
   - anon key는 `npx supabase projects api-keys --project-ref jdnweuctfbvovslzqgxg` (공개용 anon 키만 사용, service_role 키는 어디에도 넣지 않는다)
3. 웹 (`web/`): 환경변수 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_WORKER_URL=https://tree-worker.nkia13542.workers.dev`, `VITE_CONTACT_EMAIL` 을 준 채 `npx vite build` → `npx wrangler deploy`
4. 확인: `/t/AAAAAAAAAAAAAAAAAAAAAA` 가 "트리를 찾을 수 없어요", `curl -I -H "Origin: https://wimt.nkia13542.workers.dev" https://tree-worker.nkia13542.workers.dev/img/preset-01` 응답에 `Access-Control-Allow-Origin`

배포 후 사용자가 직접 할 일
- [ ] Supabase SQL Editor: `update public.app_config set admin_email = '<관리자 이메일>';` (저장소에 커밋 금지)
- [ ] 처리방침 문의 이메일(`VITE_CONTACT_EMAIL`) 확정 후 웹 재배포
- [ ] 처리방침 문구 검토

## 6. 운영 점검

- 12월 25일 0시(KST): 실서버에서 내 트리의 장식을 눌러 편지가 열리는지 확인 (`get_my_letters`가 `not_open` 대신 목록 반환).
- 사용량: Supabase 대시보드 Usage(DB 용량, Auth 메일), Cloudflare 대시보드 Workers 요청 수 · R2 저장 용량/요청 수.
- 한도 근접 시: 업로드 총량은 `app_config.max_uploads_total`(200000)로 막혀 있음. 메일 발송은 Auth Rate Limit(시간당 80)과 Google Workspace 일일 한도. 필요하면 `max_uploads_total`을 낮춘다.

## 7. 2027-01-31 일괄 삭제 절차

처리방침에 약속한 삭제. 2027-01-31에 아래를 순서대로 실행하고 날짜를 기록한다.
1. R2: `npx wrangler r2 bucket delete tree-ornaments` 는 빈 버킷만 지우므로, 먼저 Cloudflare 대시보드 R2 > tree-ornaments 에서 객체 전체 삭제(또는 수명 주기 규칙으로 전체 만료) → 버킷 삭제.
2. Supabase: 대시보드 Settings > General > Delete project ("What's in your tree"). 계정·편지·보낸 사람 기록(`sender_records`)·Auth 사용자가 모두 삭제된다.
3. Cloudflare: Workers `wimt`, `tree-worker` 삭제 (`npx wrangler delete --name wimt`, `npx wrangler delete --name tree-worker`).
4. GitHub 저장소의 코드에는 개인정보가 없으므로 그대로 둔다.
