const MESSAGES: Record<string, string> = {
  not_authenticated: '로그인이 필요해요',
  not_verified: '이메일 인증을 먼저 완료해 주세요',
  banned: '이용이 제한된 계정이에요',
  forbidden: '권한이 없어요',
  bad_input: '입력 내용을 다시 확인해 주세요',
  bad_image: '이미지 형식이나 크기가 맞지 않아요',
  not_found: '찾을 수 없어요',
  already_exists: '이미 트리를 만들었어요',
  shape_locked: '장식이 달린 뒤에는 모양을 바꿀 수 없어요',
  rate_limited: '너무 많이 시도했어요. 잠시 후 다시 시도해 주세요',
  own_tree: '내 트리에는 장식을 달 수 없어요',
  closed: '장식 달기가 마감됐어요',
  tree_full: '이 트리는 장식이 가득 찼어요',
  per_tree_limit: '한 트리에는 장식을 더 달 수 없어요',
  daily_limit: '오늘 보낼 수 있는 장식을 모두 사용했어요',
  upload_limit: '오늘 올릴 수 있는 이미지 수를 넘었어요',
  storage_full: '저장 공간이 가득 찼어요',
  storage_error: '이미지를 저장하지 못했어요. 다시 시도해 주세요',
  bad_photo: '이 사진은 열 수 없어요. JPG나 PNG로 다시 골라 주세요',
  not_open: '아직 편지를 열 수 없어요',
}

export const messageFor = (code: string) => MESSAGES[code] ?? '잠시 후 다시 시도해 주세요'
