# 틀 고르기 + 사진 넣기 (/t/:key/decorate, 틀 단계) — 디자인 분석

Higgsfield 시안은 만들지 못했습니다. 통제 결정 R14에 따라 9:16 시안 1장(gpt_image_2_6, `use_free_gens`)을 1회 시도했으나 "use_free_gens is not supported for gpt_image_2_6 (Free generations can be spent only on Higgsfield Isekai)" 로 즉시 거부되었고, 유료 모델은 쓰지 않았습니다. DESIGN.md, `design/reference/`, 구현된 `decorate-impl-pick.png`, `decorate-impl-place.png` 를 바탕으로 분석해 구현했습니다.

## 종류 (390x844) — `frame-impl-kind.png`
기존 8종 프리셋 그리드 아래에 윤곽 pill "틀 고르기" 한 개(전체 폭, 52px). 프리셋을 고르면 다음, "틀 고르기"를 누르면 틀 단계로 이동. "틀 그리기"는 Task 16 전까지 렌더하지 않음.

## 틀 단계 — `frame-impl-pick.png`, `frame-impl-photo.png`
제목 "틀에 사진을 넣어요". 위에서 아래로: 틀 5종 라디오 카드(원·별·하트·종·양말, 48px 윤곽 미리보기 + 한글 이름, 선택 = 빨강 테두리) → 정사각 캔버스(300px, 종이색 바탕, 사진이 틀 모양으로 잘림, 잉크색 #1A1A1A 외곽선 + 둥근 이음) → 한 줄 도구: − / "사진 고르기" / + (각 52px) → 오류 한 줄(role=alert) → 이전 · 다음(사진 전 비활성). 카드 안 카드 없음, 사진 아래 설명 문구 없음. 산 그림 위의 윤곽 버튼은 반투명 종이색 바탕으로 가독성 확보.

조작: 한 손가락 끌기 · 두 손가락 확대(Pointer Events, touch-action none) · − / + 버튼 · 키보드(화살표, +/-). 사진은 항상 틀을 덮음(틈 없음).

## 배치 / 완료 — `frame-impl-tree.png`
기존 단계와 동일. 배치 중에는 로컬 미리보기를 글로우로 표시, 완료 화면에는 올린 이미지가 트리에 달린 모습(48px에서 별 모양 식별 가능).

## 데스크톱 1440x900 — `frame-impl-desktop.png`
기존 520px 열 가운데 정렬. 캔버스 320px.
