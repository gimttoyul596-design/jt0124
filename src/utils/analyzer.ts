import {
  AnalyticsSummary,
  ApplicantRecord,
  ColumnMapping,
  DuplicateGroup,
  ProgramQuotas,
  ProgramType,
  RawRecord,
  ScoreBreakdown,
  ScoringRubric,
  SelectionStatus,
  ValidationIssue,
} from '../types/applicant';
import {
  extractDistrict,
  normalizeAppliedDate,
  normalizeBirthDateAndAge,
  normalizeGender,
  normalizePhone,
  normalizeProgramType,
  parseBooleanFlag,
  parseNumericScore,
} from './koreanParser';

export const DEFAULT_QUOTAS: ProgramQuotas = {
  공익활동형: 760,
  노인역량활용: 520,
  공동체사업단: 132,
  취업알선형: 80,
  미분류: 0,
};

export const CHEONAN_CITY_QUOTAS: ProgramQuotas = {
  공익활동형: 3466,
  노인역량활용: 1913,
  공동체사업단: 225,
  취업알선형: 198,
  미분류: 0,
};

export const DEFAULT_RUBRIC: ScoringRubric = {
  age80Plus: 25,
  age75To79: 22,
  age70To74: 18,
  age65To69: 15,
  ageUnder65: 10,
  basicPension: 10,
  singleHousehold: 10,
  lowIncome: 10,
  newApplicant: 10,
  certificate: 5,
  interviewMaxScore: 30,
  interviewCriteria: [
    {
      id: 'motivation',
      label: '참여의지 및 성실성',
      desc: '근무 의욕, 출결·규정 준수 태도',
      maxScore: 10,
      gradeGuide: '상 10 · 중 7 · 하 4',
    },
    {
      id: 'suitability',
      label: '직무 적합성 및 역량',
      desc: '희망 사업단 이해도, 관련 경험·숙련도',
      maxScore: 10,
      gradeGuide: '상 10 · 중 7 · 하 4',
    },
    {
      id: 'health',
      label: '건강상태 및 안전 수행력',
      desc: '현장 활동 및 보행·근무 수행 가능 여부',
      maxScore: 5,
      gradeGuide: '상 5 · 중 3 · 하 1',
    },
    {
      id: 'communication',
      label: '의사소통 및 협동성',
      desc: '동료·수요처와의 원활한 소통 및 배려',
      maxScore: 5,
      gradeGuide: '상 5 · 중 3 · 하 1',
    },
  ],
};

export function isInterviewProgram(programType: ProgramType): boolean {
  return programType === '노인역량활용' || programType === '공동체사업단';
}

export function isBasicPensionRequired(programType: ProgramType): boolean {
  return programType !== '노인역량활용' && programType !== '공동체사업단';
}

export const PROGRAM_TYPES: ProgramType[] = [
  '공익활동형',
  '노인역량활용',
  '공동체사업단',
  '취업알선형',
  '미분류',
];

export function buildApplicantsFromRaw(
  rows: RawRecord[],
  mapping: ColumnMapping,
  rubric: ScoringRubric,
  quotas: ProgramQuotas,
  referenceDate: Date = new Date()
): ApplicantRecord[] {
  const initial: ApplicantRecord[] = rows.map((raw, idx) => {
    const getVal = (key: keyof ColumnMapping) => {
      const col = mapping[key];
      return col ? String(raw[col] ?? '').trim() : '';
    };

    const name = getVal('name') || `미기재_${idx + 1}`;
    const rawBirthDate = getVal('birthDate');
    const birthParsed = normalizeBirthDateAndAge(rawBirthDate, referenceDate);
    const gender = normalizeGender(getVal('gender'), rawBirthDate);

    const rawPhone = getVal('phone');
    const phoneParsed = normalizePhone(rawPhone);

    const address = getVal('address');
    const districtParsed = extractDistrict(address, getVal('district'));

    const rawProgramType = getVal('programType');
    const programParsed = normalizeProgramType(rawProgramType);

    const desiredJob = getVal('desiredJob');
    const basicPension = parseBooleanFlag(getVal('basicPension'), ['기초연금', '수급', '대상', '완료']);
    const singleHousehold = parseBooleanFlag(getVal('singleHousehold'), ['독거', '1인', '단독']);
    const lowIncome = parseBooleanFlag(getVal('lowIncome'), ['차상위', '수급', '기초생활', '저소득', '의료', '주거']);
    const newApplicant = parseBooleanFlag(getVal('newApplicant'), ['신규', '초회', '미참여']);
    const certificate = getVal('certificate');
    const interviewScore = parseNumericScore(getVal('interviewScore'));
    const concurrentWork = parseBooleanFlag(getVal('concurrentWork'), ['중복', '참여중', '생계급여', '타일자리', '근로중']);
    const appliedAt = normalizeAppliedDate(getVal('appliedAt'));
    const notes = getVal('notes');

    return {
      id: `app-${idx + 1}`,
      rowIndex: idx + 1,
      name,
      rawBirthDate,
      birthDate: birthParsed.birthDate,
      age: birthParsed.age,
      gender,
      rawPhone,
      phone: phoneParsed.formatted,
      address,
      district: districtParsed.district,
      programType: programParsed.program,
      rawProgramType,
      desiredJob,
      basicPension,
      singleHousehold,
      lowIncome,
      newApplicant,
      certificate,
      interviewScore,
      concurrentWork,
      appliedAt,
      notes,
      rawData: raw,
      issues: [],
      duplicateGroupId: null,
      scoreBreakdown: {
        ageScore: 0,
        basicPensionScore: 0,
        singleHouseholdScore: 0,
        lowIncomeScore: 0,
        newApplicantScore: 0,
        certificateScore: 0,
        interviewScore: 0,
        total: 0,
      },
      totalScore: 0,
      programRank: null,
      autoStatus: '예비 대기',
      manualStatus: null,
      finalStatus: '예비 대기',
      wasNormalized: {
        phone: phoneParsed.changed,
        birthDate: birthParsed.changed,
        district: districtParsed.extracted,
        programType: programParsed.changed,
      },
    };
  });

  return reevaluateApplicants(initial, rubric, quotas);
}

export function calculateScore(record: ApplicantRecord, rubric: ScoringRubric): ScoreBreakdown {
  let ageScore = 0;
  if (record.age !== null) {
    if (record.age >= 80) ageScore = rubric.age80Plus;
    else if (record.age >= 75) ageScore = rubric.age75To79;
    else if (record.age >= 70) ageScore = rubric.age70To74;
    else if (record.age >= 65) ageScore = rubric.age65To69;
    else ageScore = rubric.ageUnder65;
  }

  const basicPensionScore =
    isBasicPensionRequired(record.programType) && record.basicPension ? rubric.basicPension : 0;
  const singleHouseholdScore = record.singleHousehold ? rubric.singleHousehold : 0;
  const lowIncomeScore = record.lowIncome ? rubric.lowIncome : 0;
  const newApplicantScore = record.newApplicant ? rubric.newApplicant : 0;
  const hasCert = Boolean(
    record.certificate &&
      !['없음', '해당없음', '-', 'x', '무'].includes(record.certificate.trim().toLowerCase())
  );
  const certificateScore = hasCert ? rubric.certificate : 0;

  const interviewScore =
    isInterviewProgram(record.programType) && record.interviewScore !== null
      ? Math.min(rubric.interviewMaxScore, Math.max(0, record.interviewScore))
      : 0;

  const rawTotal =
    ageScore +
    basicPensionScore +
    singleHouseholdScore +
    lowIncomeScore +
    newApplicantScore +
    certificateScore +
    interviewScore;

  // 면접점수를 포함해도 총점은 100점을 초과할 수 없음
  const total = Math.min(100, rawTotal);

  return {
    ageScore,
    basicPensionScore,
    singleHouseholdScore,
    lowIncomeScore,
    newApplicantScore,
    certificateScore,
    interviewScore,
    total,
  };
}

export function reevaluateApplicants(
  records: ApplicantRecord[],
  rubric: ScoringRubric,
  quotas: ProgramQuotas
): ApplicantRecord[] {
  // 1. Detect duplicate groups (by name + birthDate OR exact phone when non-empty)
  const keyToIds = new Map<string, Set<string>>();
  const addKey = (key: string, id: string) => {
    if (!keyToIds.has(key)) keyToIds.set(key, new Set());
    keyToIds.get(key)!.add(id);
  };

  records.forEach((rec) => {
    const cleanName = rec.name.replace(/\s+/g, '');
    if (cleanName && rec.birthDate) {
      addKey(`nb:${cleanName}|${rec.birthDate}`, rec.id);
    }
    if (cleanName && rec.phone) {
      addKey(`np:${cleanName}|${rec.phone}`, rec.id);
    }
  });

  // Union-find or connected group mapping for duplicate sets
  const idToGroupKey = new Map<string, string>();
  let dupIdx = 1;
  keyToIds.forEach((idSet) => {
    if (idSet.size > 1) {
      const existingGroup = Array.from(idSet)
        .map((id) => idToGroupKey.get(id))
        .find(Boolean);
      const groupId = existingGroup || `dup-${dupIdx++}`;
      idSet.forEach((id) => idToGroupKey.set(id, groupId));
    }
  });

  // Track which record in each duplicate group is kept (if not manually excluded)
  const dupGroupsById = new Map<string, ApplicantRecord[]>();
  records.forEach((rec) => {
    const gId = idToGroupKey.get(rec.id);
    if (gId) {
      if (!dupGroupsById.has(gId)) dupGroupsById.set(gId, []);
      dupGroupsById.get(gId)!.push(rec);
    }
  });

  // 2. Validate & score each record
  const evaluated = records.map((rec) => {
    const issues: ValidationIssue[] = [];
    const duplicateGroupId = idToGroupKey.get(rec.id) || null;

    if (duplicateGroupId) {
      issues.push({
        code: 'DUPLICATE_APPLICANT',
        severity: 'warning',
        message: '동일인 중복 신청 의심 (성명·생년월일 또는 연락처 일치)',
      });
    }

    if (rec.age === null) {
      issues.push({
        code: 'MISSING_BIRTHDATE',
        severity: 'error',
        message: '생년월일 또는 연령 정보 누락/인식 불가',
      });
    } else {
      if (rec.age < 60) {
        issues.push({
          code: 'AGE_UNDER_60',
          severity: 'error',
          message: `만 ${rec.age}세 — 노인일자리 참여 최소 연령(만 60세) 미달`,
        });
      } else if (rec.programType === '공익활동형' && rec.age < 65) {
        issues.push({
          code: 'AGE_UNDER_65_PUBLIC',
          severity: 'error',
          message: `만 ${rec.age}세 — 공익활동형 기본 연령 기준(만 65세 이상) 미달`,
        });
      }
    }

    if (rec.programType === '공익활동형' && !rec.basicPension && !rec.lowIncome) {
      issues.push({
        code: 'NO_BASIC_PENSION_PUBLIC',
        severity: 'warning',
        message: '공익활동형 신청자 중 기초연금·저소득 수급 미확인 (직역연금 여부 점검 필요)',
      });
    }

    if (!rec.phone || !normalizePhone(rec.phone).valid) {
      issues.push({
        code: 'INVALID_PHONE',
        severity: 'warning',
        message: '연락처 누락 또는 형식 오류',
      });
    }

    if (!rec.address) {
      issues.push({
        code: 'MISSING_ADDRESS',
        severity: 'info',
        message: '거주지 주소 미기재',
      });
    }

    if (rec.concurrentWork) {
      issues.push({
        code: 'CONCURRENT_WORK',
        severity: 'error',
        message: '타 일자리/생계급여 등 중복참여 제한 여부 확인 필요',
      });
    }

    const scoreBreakdown = calculateScore(rec, rubric);

    return {
      ...rec,
      issues,
      duplicateGroupId,
      scoreBreakdown,
      totalScore: scoreBreakdown.total,
    };
  });

  // 3. Rank within each programType (excluding manually excluded/duplicate excluded & hard errors)
  const programBuckets = new Map<ProgramType, ApplicantRecord[]>();
  PROGRAM_TYPES.forEach((p) => programBuckets.set(p, []));

  evaluated.forEach((rec) => {
    programBuckets.get(rec.programType)?.push(rec);
  });

  const rankMap = new Map<string, number>();
  const autoStatusMap = new Map<string, SelectionStatus>();

  programBuckets.forEach((bucket, program) => {
    const quota = quotas[program] || 0;

    // Sort eligible candidates first by score desc, then age desc, then appliedAt asc
    const eligibleForRanking = bucket
      .filter((r) => {
        if (r.manualStatus === '중복 제외' || r.manualStatus === '부적격') return false;
        const hasHardError = r.issues.some(
          (i) => i.code === 'AGE_UNDER_60' || i.code === 'AGE_UNDER_65_PUBLIC' || i.code === 'CONCURRENT_WORK'
        );
        return !hasHardError;
      })
      .sort((a, b) => {
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        if ((b.age || 0) !== (a.age || 0)) return (b.age || 0) - (a.age || 0);
        return (a.appliedAt || '9999').localeCompare(b.appliedAt || '9999');
      });

    eligibleForRanking.forEach((rec, index) => {
      const rank = index + 1;
      rankMap.set(rec.id, rank);
      const hasReviewIssue = rec.issues.some((i) => i.severity === 'error' || i.code === 'NO_BASIC_PENSION_PUBLIC');
      if (hasReviewIssue) {
        autoStatusMap.set(rec.id, '보완 필요');
      } else if (quota > 0 && rank <= quota) {
        autoStatusMap.set(rec.id, '선발 유력');
      } else {
        autoStatusMap.set(rec.id, '예비 대기');
      }
    });

    bucket.forEach((rec) => {
      if (autoStatusMap.has(rec.id)) return;
      const hasHardError = rec.issues.some(
        (i) => i.code === 'AGE_UNDER_60' || i.code === 'AGE_UNDER_65_PUBLIC' || i.code === 'CONCURRENT_WORK'
      );
      if (hasHardError) {
        autoStatusMap.set(rec.id, '부적격');
      } else {
        autoStatusMap.set(rec.id, '보완 필요');
      }
    });
  });

  return evaluated.map((rec) => {
    const autoStatus = autoStatusMap.get(rec.id) || '예비 대기';
    const finalStatus = rec.manualStatus || autoStatus;
    return {
      ...rec,
      programRank: rankMap.get(rec.id) || null,
      autoStatus,
      finalStatus,
    };
  });
}

export function extractDuplicateGroups(records: ApplicantRecord[]): DuplicateGroup[] {
  const groupsMap = new Map<string, ApplicantRecord[]>();
  records.forEach((r) => {
    if (r.duplicateGroupId) {
      if (!groupsMap.has(r.duplicateGroupId)) groupsMap.set(r.duplicateGroupId, []);
      groupsMap.get(r.duplicateGroupId)!.push(r);
    }
  });

  const groups: DuplicateGroup[] = [];
  groupsMap.forEach((recs, groupId) => {
    if (recs.length < 2) return;
    const first = recs[0];
    groups.push({
      groupId,
      keyLabel: `${first.name} (${first.birthDate || first.phone || '정보미상'})`,
      reason:
        recs.every((r) => r.birthDate && r.birthDate === first.birthDate)
          ? '성명 및 생년월일 일치'
          : '성명 및 연락처 일치',
      records: recs,
    });
  });
  return groups;
}

export function computeAnalytics(
  records: ApplicantRecord[],
  quotas: ProgramQuotas
): AnalyticsSummary {
  const totalCount = records.length;
  const activeRecords = records.filter((r) => r.finalStatus !== '중복 제외');
  const activeCount = activeRecords.length;

  const issueCount = records.filter((r) => r.issues.length > 0).length;
  const validCount = records.filter((r) => r.issues.every((i) => i.severity !== 'error')).length;

  const dupGroups = extractDuplicateGroups(records);
  const duplicateGroupCount = dupGroups.length;
  const duplicateRecordCount = dupGroups.reduce((acc, g) => acc + g.records.length, 0);

  const normalizedCount = records.filter(
    (r) =>
      r.wasNormalized.phone ||
      r.wasNormalized.birthDate ||
      r.wasNormalized.district ||
      r.wasNormalized.programType
  ).length;

  const ages = activeRecords.map((r) => r.age).filter((a): a is number => a !== null);
  const averageAge = ages.length > 0 ? Math.round((ages.reduce((a, b) => a + b, 0) / ages.length) * 10) / 10 : 0;

  const genderCounts = { 남: 0, 여: 0, 미상: 0 };
  activeRecords.forEach((r) => {
    genderCounts[r.gender] += 1;
  });

  const programStats = PROGRAM_TYPES.map((program) => {
    const bucket = activeRecords.filter((r) => r.programType === program);
    const quota = quotas[program] || 0;
    const count = bucket.length;
    const competitionRate = quota > 0 ? Math.round((count / quota) * 100) / 100 : 0;
    const eligibleCount = bucket.filter((r) => r.finalStatus !== '부적격').length;
    const selectedCount = bucket.filter(
      (r) => r.finalStatus === '선발 확정' || r.finalStatus === '선발 유력'
    ).length;
    const waitlistCount = bucket.filter((r) => r.finalStatus === '예비 대기').length;
    const avgScore =
      count > 0 ? Math.round((bucket.reduce((s, r) => s + r.totalScore, 0) / count) * 10) / 10 : 0;

    return {
      program,
      count,
      quota,
      competitionRate,
      eligibleCount,
      selectedCount,
      waitlistCount,
      avgScore,
    };
  }).filter((p) => p.program !== '미분류' || p.count > 0);

  const ageBuckets = [
    { label: '60세 미만', min: 0, max: 59 },
    { label: '60~64세', min: 60, max: 64 },
    { label: '65~69세', min: 65, max: 69 },
    { label: '70~74세', min: 70, max: 74 },
    { label: '75~79세', min: 75, max: 79 },
    { label: '80세 이상', min: 80, max: 150 },
  ];

  const ageGroups = ageBuckets
    .map((b) => {
      const inBucket = activeRecords.filter(
        (r) => r.age !== null && r.age >= b.min && r.age <= b.max
      );
      return {
        label: b.label,
        male: inBucket.filter((r) => r.gender === '남').length,
        female: inBucket.filter((r) => r.gender === '여').length,
        unknown: inBucket.filter((r) => r.gender === '미상').length,
        total: inBucket.length,
      };
    })
    .filter((g) => g.label !== '60세 미만' || g.total > 0);

  const distMap = new Map<string, number>();
  activeRecords.forEach((r) => {
    const key = r.district || '미확인';
    distMap.set(key, (distMap.get(key) || 0) + 1);
  });

  const districtStats = Array.from(distMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([district, count]) => ({
      district,
      count,
      percentage: activeCount > 0 ? Math.round((count / activeCount) * 1000) / 10 : 0,
    }));

  const jobMap = new Map<string, { count: number; program: ProgramType }>();
  activeRecords.forEach((r) => {
    const jobName = (r.desiredJob || '').trim() || `${r.programType} (세부 미기재)`;
    const existing = jobMap.get(jobName);
    if (existing) {
      existing.count += 1;
    } else {
      jobMap.set(jobName, { count: 1, program: r.programType });
    }
  });

  const desiredJobStats = Array.from(jobMap.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .map(([job, info]) => ({
      job,
      program: info.program,
      count: info.count,
      percentage: activeCount > 0 ? Math.round((info.count / activeCount) * 1000) / 10 : 0,
    }));

  const basicPensionTargetRecords = activeRecords.filter((r) =>
    isBasicPensionRequired(r.programType)
  );
  const priorityStats = {
    basicPensionCount: basicPensionTargetRecords.filter((r) => r.basicPension).length,
    basicPensionTargetCount: basicPensionTargetRecords.length,
    singleHouseholdCount: activeRecords.filter((r) => r.singleHousehold).length,
    lowIncomeCount: activeRecords.filter((r) => r.lowIncome).length,
    newApplicantCount: activeRecords.filter((r) => r.newApplicant).length,
    certificateCount: activeRecords.filter((r) => r.scoreBreakdown.certificateScore > 0).length,
  };

  const statusCounts: Record<SelectionStatus, number> = {
    '선발 확정': 0,
    '선발 유력': 0,
    '예비 대기': 0,
    '보완 필요': 0,
    '중복 제외': 0,
    부적격: 0,
  };
  records.forEach((r) => {
    statusCounts[r.finalStatus] += 1;
  });

  return {
    totalCount,
    activeCount,
    validCount,
    issueCount,
    duplicateGroupCount,
    duplicateRecordCount,
    normalizedCount,
    averageAge,
    genderCounts,
    programStats,
    ageGroups,
    districtStats,
    desiredJobStats,
    priorityStats,
    statusCounts,
  };
}
