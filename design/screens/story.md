# 인스타 스토리 이미지 (renderStory) - 디자인 분석

Higgsfield 시안은 만들지 못했습니다. 한 번 시도했지만 gpt_image_2_6이 `use_free_gens`를 지원하지 않아("Free generations can be spent only on Higgsfield Isekai") 거부되었고, 통제 결정 R14에 따라 유료 모델은 쓰지 않았습니다. 그래서 `DESIGN.md`, `assets/bg-winter-mobile.webp`, `design/reference/`와 구현된 화면을 바탕으로 작성했습니다. 구현 결과는 `story-impl-stage1.png`, `story-impl-100.png`, 모달은 `story-impl-modal.png`, `story-impl-manual.png`.

## 캔버스 1080x1920 (9:16)
- 바탕: 종이색 `#FDFAF5` 위에 `bg-winter-mobile.webp`를 cover, 아래쪽 정렬 (페이지 배경과 같은 방식). 먹 붓 산은 하단 40%.
- 인스타 안전 영역: 위 250px, 아래 340px(y>1580)에는 핵심 요소를 두지 않음.
- 1) 브랜드: "What's In My Tree" Bayon 84px, 빨강 `#E33529`, 가운데, y=334 (안전 영역 바로 아래).
- 2) 트리: y 390..1380 띠 안에 전체가 항상 들어오게 맞춤(성장 단계와 무관, 팬/줌 없음). 비율은 `ASPECT[shape]`, 색은 `COLORS` 재사용. 마스크에 `source-in`으로 색을 채우고 그 위에 잉크.
- 3) 장식: 0~1 좌표 그대로. 한 변 = 트리 너비 x clamp(0.5/sqrt(개수), 0.07, 0.16). 3개면 크게(16%), 100개면 7%로 뭉치지 않게. 업로드 사진 장식(액자)은 crossOrigin 로드, 실패하면 preset-01, 그것도 실패하면 건너뜀.
- 4) 하단 글: 종이색 그라데이션(투명-94%-투명, y 1370..1640)을 깔아 산 선이 글자와 겹치지 않게. "<이름>님의 트리 · 장식 N개" Black Han Sans 64px(길면 2px씩 줄여 40px까지, 그래도 넘으면 이름을 코드포인트 단위로 말줄임 "…"), 먹색, y=1450. "12월 25일에 열려요" Pretendard 600 44px 빨강, y=1530. 링크·키는 그리지 않음.
- 색은 빨강 하나(브랜드, 날짜)와 먹(이름)만. 가운데 정렬로 좌우 여백 동일.

## 공유 모달 (390x844)
- 제목 "인스타 스토리"(Black Han Sans, 빨강), 9:16 미리보기(최대 52svh, 길게 눌러 저장 가능: pointer-events/user-select/touch-callout 규칙 없음), 버튼 "공유하기 · 저장하기"(52px), 상태 줄 role=status, 닫기.
- 인앱 브라우저(UA에 Instagram): 같은 이미지 + "이미지를 길게 눌러 저장한 뒤 스토리에 올려 주세요" + 링크 복사.
