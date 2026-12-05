/**
 * 가맹점 이름으로 카테고리를 짐작하는 표. 사용자의 지난 기록에서 못 찾았을 때만 쓴다.
 * 시드 카테고리 id 로 먼저 찾고, 없으면 이름에 labels 의 낱말이 든 카테고리를 쓴다 —
 * 서버에서 내려받은 카테고리는 id 가 시드와 다르다. 둘 다 없으면 그 줄은 쓰이지 않는다.
 */
export const CATEGORY_KEYWORDS: readonly {
  categoryId: string;
  labels: readonly string[];
  words: readonly string[];
}[] = [
  {
    categoryId: 'cafe',
    labels: ['카페', '커피', '간식'],
    words: ['스타벅스', '투썸', '이디야', '메가커피', '메가엠지씨', '컴포즈', '빽다방', '커피', '카페', '베이커리', '파리바게뜨', '뚜레쥬르', '던킨', '배스킨'],
  },
  {
    categoryId: 'transport',
    labels: ['교통', '차량'],
    words: ['택시', '카카오T', '카카오모빌리티', '코레일', 'SRT', '고속버스', '지하철', '버스', '주유', '주차', '하이패스', '티머니', '쏘카'],
  },
  {
    categoryId: 'subscription',
    labels: ['구독'],
    words: ['넷플릭스', 'NETFLIX', '유튜브', 'YOUTUBE', '디즈니', '웨이브', '티빙', '멜론', 'SPOTIFY', 'APPLE.COM', 'GOOGLE'],
  },
  {
    categoryId: 'telecom',
    labels: ['통신'],
    words: ['SKT', 'SK텔레콤', 'KT통신', 'LGU+', '유플러스', '통신요금', '알뜰폰'],
  },
  {
    categoryId: 'health',
    labels: ['건강', '의료', '병원'],
    words: ['병원', '의원', '약국', '치과', '한의원', '헬스', '필라테스', '요가'],
  },
  {
    categoryId: 'culture',
    labels: ['문화', '여가'],
    words: ['CGV', '메가박스', '롯데시네마', '영화', '서점', '교보문고', '예스24', '알라딘', '공연', '전시'],
  },
  {
    categoryId: 'beauty',
    labels: ['미용', '뷰티'],
    words: ['올리브영', '미용실', '헤어', '네일', '화장품'],
  },
  {
    categoryId: 'travel',
    labels: ['여행'],
    words: ['항공', '호텔', '숙박', '에어비앤비', 'AIRBNB', '야놀자', '여기어때', '면세점'],
  },
  {
    categoryId: 'education',
    labels: ['교육'],
    words: ['학원', '인강', '클래스', '교육', '수강'],
  },
  {
    categoryId: 'shopping',
    labels: ['쇼핑'],
    words: ['쿠팡', '네이버페이', '11번가', 'G마켓', '지마켓', '옥션', 'SSG', '무신사', '백화점', '다이소', '이케아', '아울렛'],
  },
  {
    categoryId: 'living',
    labels: ['생활', '마트'],
    words: ['이마트', '홈플러스', '롯데마트', '코스트코', '마트', '세탁', '관리비', '도시가스', '전기요금'],
  },
  {
    categoryId: 'food',
    labels: ['식비', '식사', '외식'],
    words: ['식당', '김밥', '분식', '치킨', '피자', '버거', '맥도날드', '롯데리아', '국밥', '반점', '초밥', '고기', '갈비', '찌개', '우동', '배달의민족', '우아한형제들', '요기요', '쿠팡이츠', '편의점', 'GS25', '씨유', 'CU', '세븐일레븐', '이마트24'],
  },
];
