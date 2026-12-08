# 남의 트리 (/t/:key) — 디자인 분석

Higgsfield 시안은 만들지 못했습니다. gpt_image_2_6 에 `use_free_gens` 를 쓰자 "free generations can be spent only on Higgsfield Isekai" 로 즉시 거부되었고(대기열 문제 이전에 모델이 무료 불가), 유료 모델은 쓰지 않았습니다 (통제 결정 R14). 그래서 `visit.png` 없이 DESIGN.md, `design/reference/`, 구현된 `/me` 화면(`mytree-impl-mobile.png`)을 바탕으로 작성했습니다.

## 방향
/me 와 같은 세계: 종이색 배경, 하단 먹 붓 산, 빨강 하나, 앞에 눈. 카드 없음, 설명 문구 없음.

## 모바일 390x844
1. 상단 줄: 브랜드(좌) / 작은 밑줄 링크 "내 트리 보러 가기"(우, 로그인이면 /me, 아니면 /).
2. 제목 "<이름>님의 트리": 빨강 Bayon 계열 display, clamp(30px, 8.5vw, 48px), 이름은 텍스트로만 출력, 길면 줄바꿈(overflow-wrap:anywhere).
3. 중앙: TreeView 가 남는 높이 사용. 장식을 눌러도 아무것도 열리지 않음.
4. "받은 장식 N개" 한 줄(굵게, 가운데).
5. 맨 아래: 전폭 빨강 pill "장식 달기"(52px). 마감이면 버튼 대신 "편지 접수가 끝났어요", 이미 2개 보냈으면 "이 트리에는 2개까지 달 수 있어요". CTA 는 flex 열의 마지막 항목이라 트리 위에 겹치지 않고 `env(safe-area-inset-bottom)` 은 .mytree 패딩이 처리.

## 데스크톱 1440x900
760px 중앙 열, CTA 는 320px 가운데 정렬.

## 오류 화면
not_found/bad_input/잘못된 키: "트리를 찾을 수 없어요" + "처음으로 가기". rate_limited 및 기타: messageFor(code) + 다시 시도.
