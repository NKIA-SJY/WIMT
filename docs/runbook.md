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
