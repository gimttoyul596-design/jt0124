import { ColumnMapping, RawRecord } from '../types/applicant';

export const SAMPLE_MAPPING: ColumnMapping = {
  name: '성명',
  birthDate: '생년월일',
  gender: '성별',
  phone: '연락처',
  address: '거주지 주소',
  district: '',
  programType: '신청유형',
  desiredJob: '희망사업명',
  basicPension: '기초연금',
  singleHousehold: '독거여부',
  lowIncome: '차상위·수급',
  newApplicant: '신규참여',
  certificate: '보유자격·경력',
  interviewScore: '면접점수',
  concurrentWork: '타사업참여',
  appliedAt: '접수일자',
  notes: '비고',
};

const LAST_NAMES = [
  '김', '이', '박', '최', '정', '강', '조', '윤', '장', '임',
  '한', '오', '서', '신', '권', '황', '안', '송', '류', '홍',
  '전', '고', '문', '양', '손',
];

const MALE_FIRST = [
  '영수', '영호', '정수', '성호', '광수', '상철', '병철', '동수', '종수', '기영',
  '춘식', '용호', '재호', '태호', '명수', '창수', '성수', '진호', '현수', '민수',
  '영철', '경수', '철수', '상호', '용수', '종호', '기철', '덕수', '만수', '봉수',
  '원식', '재식', '태영', '형식', '희철',
];

const FEMALE_FIRST = [
  '영자', '순자', '영숙', '정숙', '미숙', '옥순', '춘자', '명자', '정자', '말순',
  '순옥', '경자', '현숙', '인숙', '금자', '복순', '영희', '순희', '정희', '미자',
  '옥자', '춘희', '명숙', '경숙', '혜숙', '은숙', '선자', '화자', '길자', '말자',
  '연순', '월순', '귀순', '분임', '점순',
];

const DISTRICTS = [
  { gu: '동남구', dong: '신부동', road: '만남로', weight: 12 },
  { gu: '동남구', dong: '청룡동', road: '청수14로', weight: 10 },
  { gu: '동남구', dong: '원성1동', road: '원성로', weight: 8 },
  { gu: '동남구', dong: '봉명동', road: '봉명로', weight: 7 },
  { gu: '동남구', dong: '일봉동', road: '용곡2길', weight: 7 },
  { gu: '동남구', dong: '목천읍', road: '충절로', weight: 5 },
  { gu: '동남구', dong: '병천면', road: '아우내순대길', weight: 4 },
  { gu: '서북구', dong: '쌍용1동', road: '충무로', weight: 11 },
  { gu: '서북구', dong: '쌍용2동', road: '쌍용대로', weight: 9 },
  { gu: '서북구', dong: '성정2동', road: '성정중1길', weight: 9 },
  { gu: '서북구', dong: '불당1동', road: '불당25로', weight: 8 },
  { gu: '서북구', dong: '백석동', road: '한들3로', weight: 7 },
  { gu: '서북구', dong: '부성1동', road: '두정중1길', weight: 9 },
  { gu: '서북구', dong: '성환읍', road: '성환중앙로', weight: 6 },
];

const WEIGHTED_DISTRICTS = DISTRICTS.flatMap((d) => Array(d.weight).fill(d));

// 천안시시니어클럽 공식 홈페이지(cascsniorclub.co.kr) 운영 사업단 전체 반영
const JOBS_BY_PROGRAM: Record<string, string[]> = {
  공익활동형: [
    '학교가꿈이',
    '급식돌봄이',
    '아동안전돌봄이',
    '마을사랑',
    '도시농부',
    '에코천안',
  ],
  노인역량활용: [
    '가스안전관리원',
    '시니어안전지킴이',
    '시니어공공서비스지원단',
    '참사랑·아이사랑·어린이집돌봄이',
    '유아돌봄',
    '남산센터돌봄이',
    '발달장애인활동매니저',
    '강사파견',
    '시니어컨설턴트',
    '시니어금융서비스지원단',
    '공공의료서포터즈',
    '도서관서포터즈',
  ],
  공동체사업단: [
    '너두나두 호두과자',
    '실버카페(남산의봄·버들의봄)',
    '독립기념관 Cafe 별무리',
    '힐링 족욕카페 까멜리아',
    'GS25 시니어동행편의점',
    '고기밥상',
    '밥상피자',
    '별꽃공작소',
  ],
  취업알선형: [
    '민간기업 경비·주차관리',
    '공동주택 미화·시설관리',
    '유통매장 진열·보조',
    '요양·돌봄 보조인력',
  ],
};

const CERTS = [
  '없음',
  '없음',
  '없음',
  '요양보호사 1급',
  '사회복지사 2급',
  '바리스타 2급',
  '보육교사',
  '경비원 신임교육 이수',
  '조리사 자격증',
];

/**
 * 천안시시니어클럽 모집 정원 1,492명 기준 (공익 760 · 역량활용 520 · 공동체 132 · 취업알선 80)
 * 정원 대비 약 1.15:1 경쟁률 수준의 현실적 신청 DB(총 1,732건) 생성
 */
export function generateSampleRawRecords(): RawRecord[] {
  const rows: RawRecord[] = [];
  let seed = 202701492;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

  const programCounts: Array<{ raw: string; count: number }> = [
    { raw: '공익활동형', count: 878 },
    { raw: '노인역량활용', count: 472 },
    { raw: '사회서비스형', count: 126 }, // 구 명칭 혼용 자동 현행화 확인용
    { raw: '공동체사업단', count: 118 },
    { raw: '시장형', count: 38 }, // 구 명칭 혼용
    { raw: '취업알선형', count: 92 },
  ];

  const seenIdentity = new Set<string>();
  let globalIdx = 0;

  programCounts.forEach(({ raw: progRaw, count }) => {
    for (let k = 0; k < count; k++) {
      const i = globalIdx++;
      const isFemale = rand() < 0.62;
      const last = LAST_NAMES[i % LAST_NAMES.length];
      const first = isFemale ? pick(FEMALE_FIRST) : pick(MALE_FIRST);
      const name = `${last}${first}`;

      let birthYear: number;
      if (progRaw === '공익활동형') {
        birthYear = 1941 + Math.floor(rand() * 20);
      } else {
        birthYear = 1950 + Math.floor(rand() * 15);
      }

      let mmNum = 1 + Math.floor(rand() * 12);
      let ddNum = 1 + Math.floor(rand() * 28);
      let identityKey = `${name}|${birthYear}-${mmNum}-${ddNum}`;
      let guard = 0;
      while (seenIdentity.has(identityKey) && guard < 30) {
        ddNum = ((ddNum + guard) % 28) + 1;
        mmNum = ((mmNum + guard) % 12) + 1;
        identityKey = `${name}|${birthYear}-${mmNum}-${ddNum}`;
        guard++;
      }
      seenIdentity.add(identityKey);

      const mm = String(mmNum).padStart(2, '0');
      const dd = String(ddNum).padStart(2, '0');

      let birthStr = `${birthYear}-${mm}-${dd}`;
      if (i % 19 === 0) birthStr = `${String(birthYear).slice(2)}${mm}${dd}`;
      else if (i % 29 === 0) birthStr = `${birthYear}.${mm}.${dd}`;

      const mid = String(2000 + Math.floor(rand() * 7999));
      const end = String(1000 + Math.floor(rand() * 8999));
      let phoneStr = `010-${mid}-${end}`;
      if (i % 17 === 0) phoneStr = `010${mid}${end}`;
      else if (i % 31 === 0) phoneStr = `010.${mid}.${end}`;

      const dist = pick(WEIGHTED_DISTRICTS);
      const bldgNum = 10 + Math.floor(rand() * 180);
      const address = `충청남도 천안시 ${dist.gu} ${dist.road} ${bldgNum} (${dist.dong})`;

      const normProgKey =
        progRaw === '사회서비스형'
          ? '노인역량활용'
          : progRaw === '시장형'
          ? '공동체사업단'
          : progRaw;
      const desiredJob = pick(JOBS_BY_PROGRAM[normProgKey]);

      const basicPension =
        normProgKey === '노인역량활용' || normProgKey === '공동체사업단'
          ? '해당없음'
          : normProgKey === '공익활동형'
          ? rand() < 0.96
            ? '수급'
            : '미수급'
          : birthYear <= 1961
          ? rand() < 0.72
            ? '수급'
            : '미수급'
          : '미수급';
      const singleHousehold = rand() < 0.35 ? '독거' : '일반가구';
      const lowIncome = rand() < 0.16 ? '차상위' : '해당없음';
      const newApplicant = rand() < 0.41 ? '신규' : '기존참여';
      const cert =
        normProgKey === '공익활동형'
          ? rand() < 0.14
            ? pick(CERTS)
            : '없음'
          : pick(CERTS);

      const interviewScoreVal =
        normProgKey === '노인역량활용' || normProgKey === '공동체사업단'
          ? rand() < 0.04
            ? '' // 일부 면접 미실시/미입력 건 포함
            : String(16 + Math.floor(rand() * 15)) // 16~30점
          : '';

      const appDay = String(1 + Math.floor(rand() * 25)).padStart(2, '0');
      const appliedAt = `2026-11-${appDay}`;

      rows.push({
        성명: name,
        생년월일: birthStr,
        성별: isFemale ? '여' : '남',
        연락처: phoneStr,
        '거주지 주소': address,
        신청유형: progRaw,
        희망사업명: desiredJob,
        기초연금: basicPension,
        독거여부: singleHousehold,
        '차상위·수급': lowIncome,
        신규참여: newApplicant,
        '보유자격·경력': cert,
        면접점수: interviewScoreVal,
        타사업참여: '없음',
        접수일자: appliedAt,
        비고: '',
      });
    }
  });

  // Inject realistic administrative anomalies / edge cases for inspection & cleanup demonstration
  const duplicateSourceIndices = [12, 145, 420, 750, 980, 1250, 1480, 1620];
  duplicateSourceIndices.forEach((idx, dIdx) => {
    const src = rows[idx];
    if (!src) return;
    rows.push({
      ...src,
      신청유형: dIdx % 2 === 0 ? '공동체사업단' : src['신청유형'],
      희망사업명: dIdx % 2 === 0 ? '너두나두 호두과자' : src['희망사업명'],
      연락처: String(src['연락처']).replace(/-/g, ''),
      접수일자: '2026-11-26',
      비고: dIdx % 2 === 0 ? '타 사업단 중복지원 의심' : '방문·온라인 중복 접수',
    });
  });

  // Age under 65 applying for 공익활동형
  [45, 312, 620].forEach((idx) => {
    if (!rows[idx]) return;
    rows[idx]['생년월일'] = '1963-05-14';
    rows[idx]['기초연금'] = '미수급';
    rows[idx]['비고'] = '공익활동형 연령 기준(만 65세) 확인 필요';
  });

  // Age under 60 (ineligible)
  [210, 1110].forEach((idx) => {
    if (!rows[idx]) return;
    rows[idx]['생년월일'] = '1968-09-02';
    rows[idx]['비고'] = '만 60세 미만 신청 확인 필요';
  });

  // Missing phone numbers
  [88, 510, 1340].forEach((idx) => {
    if (!rows[idx]) return;
    rows[idx]['연락처'] = '';
    rows[idx]['비고'] = '대리 접수(연락처 미기재)';
  });

  // Concurrent work flags
  [330, 1080, 1550].forEach((idx) => {
    if (!rows[idx]) return;
    rows[idx]['타사업참여'] = '타일자리 참여중';
    rows[idx]['비고'] = '타 일자리·생계급여 중복참여 확인 필요';
  });

  return rows;
}
