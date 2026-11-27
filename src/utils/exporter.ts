import * as XLSX from 'xlsx';
import { AnalyticsSummary, ApplicantRecord } from '../types/applicant';
import { isBasicPensionRequired, PROGRAM_TYPES } from './analyzer';

export function exportOrganizedExcel(
  records: ApplicantRecord[],
  analytics: AnalyticsSummary,
  filePrefix: string = '노인일자리_신청DB_분석정리'
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: 종합 분석 요약
  const summaryRows: Array<Array<string | number>> = [
    ['노인일자리 신청 DB 종합 분석 요약'],
    ['생성 일시', new Date().toLocaleString('ko-KR')],
    [],
    ['1. 전체 신청 현황'],
    ['총 접수 건수', analytics.totalCount],
    ['중복 제외 유효 접수 건수', analytics.activeCount],
    ['중복 의심 그룹 수', analytics.duplicateGroupCount],
    ['자격/형식 점검 필요 건수', analytics.issueCount],
    ['평균 연령(만)', analytics.averageAge],
    ['남성 / 여성 / 미상', `${analytics.genderCounts.남} / ${analytics.genderCounts.여} / ${analytics.genderCounts.미상}`],
    [],
    ['2. 사업유형별 신청 및 정원 대비 경쟁률'],
    ['사업유형', '신청인원', '모집정원', '경쟁률', '선발유력·확정', '예비대기', '평균점수'],
    ...analytics.programStats.map((p) => [
      p.program,
      p.count,
      p.quota,
      p.quota > 0 ? `${p.competitionRate}:1` : '-',
      p.selectedCount,
      p.waitlistCount,
      p.avgScore,
    ]),
    [],
    ['3. 연령대별 성별 분포'],
    ['연령대', '남성', '여성', '미상', '합계'],
    ...analytics.ageGroups.map((g) => [g.label, g.male, g.female, g.unknown, g.total]),
    [],
    ['4. 행정동별 신청 분포'],
    ['행정동/지역', '인원', '비율(%)'],
    ...analytics.districtStats.map((d) => [d.district, d.count, d.percentage]),
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 24 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, '종합분석요약');

  // Sheet 2: 정제된 신청자 전체 DB (사업유형 · 사업단별 점수순 정렬)
  const sortedCleaned = [...records].sort((a, b) => {
    const progCmp =
      PROGRAM_TYPES.indexOf(a.programType) - PROGRAM_TYPES.indexOf(b.programType);
    if (progCmp !== 0) return progCmp;
    const jobA = (a.desiredJob || '').trim() || '세부 미기재';
    const jobB = (b.desiredJob || '').trim() || '세부 미기재';
    const jobCmp = jobA.localeCompare(jobB, 'ko');
    if (jobCmp !== 0) return jobCmp;
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return a.rowIndex - b.rowIndex;
  });

  const cleanedRows = sortedCleaned.map((r) => ({
    연번: r.rowIndex,
    최종상태: r.finalStatus,
    사업유형: r.programType,
    유형내순위: r.programRank ?? '-',
    선발점수: r.totalScore,
    성명: r.name,
    성별: r.gender,
    생년월일: r.birthDate || r.rawBirthDate,
    만나이: r.age ?? '-',
    연락처: r.phone || r.rawPhone,
    행정동: r.district,
    거주지주소: r.address,
    희망사업명: r.desiredJob,
    기초연금: isBasicPensionRequired(r.programType)
      ? r.basicPension
        ? '수급'
        : '미수급'
      : '해당없음',
    독거여부: r.singleHousehold ? '독거' : '일반',
    '차상위·수급': r.lowIncome ? '해당' : '해당없음',
    신규참여: r.newApplicant ? '신규' : '기존',
    '자격증·경력': r.certificate || '-',
    면접점수:
      r.programType === '노인역량활용' || r.programType === '공동체사업단'
        ? r.interviewScore ?? '미입력'
        : '-',
    접수일자: r.appliedAt,
    점검사항: r.issues.map((i) => i.message).join(' / ') || '정상',
    관리자메모: r.notes,
  }));

  const wsCleaned = XLSX.utils.json_to_sheet(cleanedRows);
  wsCleaned['!cols'] = [
    { wch: 6 },
    { wch: 12 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 6 },
    { wch: 12 },
    { wch: 8 },
    { wch: 15 },
    { wch: 10 },
    { wch: 32 },
    { wch: 22 },
    { wch: 10 },
    { wch: 8 },
    { wch: 12 },
    { wch: 10 },
    { wch: 18 },
    { wch: 10 },
    { wch: 12 },
    { wch: 32 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsCleaned, '정제된_전체DB');

  // Sheet 3: 유형별 선발·대기 명단 (사업단별 점수순)
  const rankedRecords = [...records]
    .filter((r) => r.finalStatus !== '중복 제외' && r.finalStatus !== '부적격')
    .sort((a, b) => {
      const progCmp =
        PROGRAM_TYPES.indexOf(a.programType) - PROGRAM_TYPES.indexOf(b.programType);
      if (progCmp !== 0) return progCmp;
      const jobA = (a.desiredJob || '').trim() || '세부 미기재';
      const jobB = (b.desiredJob || '').trim() || '세부 미기재';
      const jobCmp = jobA.localeCompare(jobB, 'ko');
      if (jobCmp !== 0) return jobCmp;
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return (a.programRank ?? 9999) - (b.programRank ?? 9999);
    })
    .map((r) => ({
      사업유형: r.programType,
      순위: r.programRank ?? '-',
      판정결과: r.finalStatus,
      종합점수: r.totalScore,
      성명: r.name,
      만나이: r.age ?? '-',
      성별: r.gender,
      연락처: r.phone,
      행정동: r.district,
      희망사업명: r.desiredJob,
      면접점수:
        r.programType === '노인역량활용' || r.programType === '공동체사업단'
          ? r.interviewScore ?? '미입력'
          : '-',
      점수구성: `연령(${r.scoreBreakdown.ageScore})+연금(${r.scoreBreakdown.basicPensionScore})+독거(${r.scoreBreakdown.singleHouseholdScore})+저소득(${r.scoreBreakdown.lowIncomeScore})+신규(${r.scoreBreakdown.newApplicantScore})+자격(${r.scoreBreakdown.certificateScore})+면접(${r.scoreBreakdown.interviewScore})`,
      비고: r.notes,
    }));

  const wsRanked = XLSX.utils.json_to_sheet(rankedRecords);
  wsRanked['!cols'] = [
    { wch: 14 },
    { wch: 8 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 8 },
    { wch: 6 },
    { wch: 15 },
    { wch: 10 },
    { wch: 22 },
    { wch: 10 },
    { wch: 44 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsRanked, '선발_대기_명단');

  // Sheet 4: 중복 및 보완 점검 대상
  const issueRows = records
    .filter((r) => r.issues.length > 0 || r.finalStatus === '중복 제외' || r.finalStatus === '부적격')
    .map((r) => ({
      연번: r.rowIndex,
      성명: r.name,
      생년월일: r.birthDate || r.rawBirthDate,
      만나이: r.age ?? '-',
      연락처: r.phone || r.rawPhone,
      신청유형: r.programType,
      현재상태: r.finalStatus,
      점검유형: r.issues.map((i) => i.message).join(' / '),
      비고: r.notes,
    }));

  const wsIssues = XLSX.utils.json_to_sheet(
    issueRows.length > 0 ? issueRows : [{ 안내: '점검이 필요한 오류 또는 중복 항목이 없습니다.' }]
  );
  wsIssues['!cols'] = [
    { wch: 6 },
    { wch: 10 },
    { wch: 12 },
    { wch: 8 },
    { wch: 15 },
    { wch: 14 },
    { wch: 12 },
    { wch: 44 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsIssues, '중복_보완점검');

  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `${filePrefix}_${today}.xlsx`);
}

export function exportCleanedCsv(
  records: ApplicantRecord[],
  filePrefix: string = '노인일자리_정제DB'
): void {
  const headers = [
    '연번',
    '최종상태',
    '사업유형',
    '유형내순위',
    '선발점수',
    '성명',
    '성별',
    '생년월일',
    '만나이',
    '연락처',
    '행정동',
    '거주지주소',
    '희망사업명',
    '기초연금',
    '독거여부',
    '차상위·수급',
    '신규참여',
    '자격증·경력',
    '면접점수',
    '접수일자',
    '점검사항',
    '관리자메모',
  ];

  const escapeCsv = (val: string | number | null | undefined) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(','),
    ...records.map((r) =>
      [
        r.rowIndex,
        r.finalStatus,
        r.programType,
        r.programRank ?? '',
        r.totalScore,
        r.name,
        r.gender,
        r.birthDate || r.rawBirthDate,
        r.age ?? '',
        r.phone || r.rawPhone,
        r.district,
        r.address,
        r.desiredJob,
        isBasicPensionRequired(r.programType) ? (r.basicPension ? '수급' : '미수급') : '해당없음',
        r.singleHousehold ? '독거' : '일반',
        r.lowIncome ? '해당' : '해당없음',
        r.newApplicant ? '신규' : '기존',
        r.certificate,
        r.programType === '노인역량활용' || r.programType === '공동체사업단'
          ? r.interviewScore ?? ''
          : '',
        r.appliedAt,
        r.issues.map((i) => i.message).join(' / '),
        r.notes,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  // UTF-8 BOM for Korean Excel compatibility
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filePrefix}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadTemplateExcel(): void {
  const wb = XLSX.utils.book_new();
  const templateRows = [
    {
      성명: '김영수',
      생년월일: '1952-03-15',
      성별: '남',
      연락처: '010-1234-5678',
      '거주지 주소': '충청남도 천안시 동남구 만남로 120 (신부동)',
      신청유형: '공익활동형',
      희망사업명: '학교 가꿈이',
      기초연금: '수급',
      독거여부: '독거',
      '차상위·수급': '해당없음',
      신규참여: '신규',
      '보유자격·경력': '없음',
      면접점수: '',
      타사업참여: '없음',
      접수일자: '2026-11-20',
      비고: '',
    },
    {
      성명: '이순자',
      생년월일: '1957-08-22',
      성별: '여',
      연락처: '010-9876-5432',
      '거주지 주소': '충청남도 천안시 서북구 충무로 45 (쌍용1동)',
      신청유형: '노인역량활용',
      희망사업명: '통합돌봄지원단',
      기초연금: '해당없음',
      독거여부: '일반가구',
      '차상위·수급': '해당없음',
      신규참여: '기존',
      '보유자격·경력': '보육교사',
      면접점수: '26',
      타사업참여: '없음',
      접수일자: '2026-11-21',
      비고: '',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(templateRows);
  ws['!cols'] = Array(16).fill({ wch: 16 });
  XLSX.utils.book_append_sheet(wb, ws, '신청자DB_입력양식');
  XLSX.writeFile(wb, '노인일자리_신청DB_표준양식.xlsx');
}
