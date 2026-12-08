// 법률 검토 전 초안 — 공개 전 운영자 확인 필요
import { useLocation, useNavigate } from 'react-router'
import { CONTACT_EMAIL } from '../lib/config'
import './pages.css'
import './privacy.css'

export default function Privacy() {
  const nav = useNavigate()
  const { key } = useLocation()
  const contact = CONTACT_EMAIL
    ? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
    : '문의 이메일은 서비스 공개 시 이 자리에 표시됩니다'
  return (
    <main className="doc">
      <p className="auth__brand" translate="no">What's In My Tree</p>
      <button className="link" onClick={() => (key === 'default' ? nav('/') : nav(-1))}>← 돌아가기</button>
      <h1 className="doc__title">개인정보 처리방침</h1>
      <p className="doc__date">시행일: 2026년 12월 20일</p>
      <p><span translate="no">What's In My Tree</span>(이하 “서비스”)는 트리에 장식과 편지를 보내는 서비스예요. 꼭 필요한 정보만 모으고, 아래 내용대로 사용해요.</p>

      <h2>1. 수집하는 항목</h2>
      <ul>
        <li>가입할 때: 이메일, 이름(표시 이름), 비밀번호. 비밀번호는 원문이 아니라 암호화한 값(해시)으로만 저장해요.</li>
        <li>장식을 보낼 때: 편지 내용과 보낸 사람 이름, 장식 이미지. 사진 장식에 올린 사진도 포함돼요.</li>
        <li>신고할 때: 신고 사유.</li>
      </ul>

      <h2>2. 이용 목적</h2>
      <ul>
        <li>로그인과 본인 확인</li>
        <li>편지를 쓴 사람 확인과 법적 대응</li>
        <li>신고된 장식의 검토와 이용 제한</li>
      </ul>

      <h2>3. 보관과 삭제</h2>
      <ul>
        <li>모든 정보는 2027년 1월 31일에 일괄 삭제해요.</li>
        <li>탈퇴하면 내 프로필, 내 트리, 내가 받은 장식과 편지는 즉시 삭제돼요.</li>
        <li>내가 보낸 편지와 보낸 사람 이메일은 법적 대응을 위해 보관 기간(2027년 1월 31일)까지 유지한 뒤 삭제해요.</li>
        <li>장식에 올린 사진은 Cloudflare에 같은 날짜까지 저장돼요. 사진은 트리 링크를 아는 누구나 볼 수 있으니 민감한 사진은 올리지 마세요.</li>
      </ul>

      <h2>4. 편지 열람 안내</h2>
      <p>편지는 12월 25일부터 트리 주인만 볼 수 있으며, 운영자는 열람하지 않습니다. 보낸 편지는 '내가 보낸 편지'에서 본인도 볼 수 있습니다.</p>

      <h2>5. 처리 위탁과 국외 이전</h2>
      <ul>
        <li>Supabase(일본 도쿄 서버) — 계정·데이터베이스</li>
        <li>Cloudflare — 이미지 저장·전송</li>
        <li>Google(Google Workspace SMTP) — 메일 발송</li>
      </ul>
      <p>정보는 국외에서 저장·처리돼요. 국외 이전 국가: 일본(Supabase), Cloudflare 글로벌 네트워크, Google.</p>

      <h2>6. 만 14세 미만</h2>
      <p>만 14세 미만은 가입할 수 없어요.</p>

      <h2>7. 문의와 개인정보 보호책임자</h2>
      <p>개인정보 보호책임자: 운영자(개인)</p>
      <p>문의: {contact}</p>
    </main>
  )
}
