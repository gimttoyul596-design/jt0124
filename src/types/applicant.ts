export type ProgramType =
  | '공익활동형'
  | '노인역량활용'
  | '공동체사업단'
  | '취업알선형'
  | '미분류';

export type SelectionStatus =
  | '선발 확정'
  | '선발 유력'
  | '예비 대기'
  | '보완 필요'
  | '중복 제외'
  | '부적격';

export type ValidationSeverity = 'error' | 'warning' | 'info';

export interface ValidationIssue {
  code:
    | 'DUPLICATE_APPLICANT'
    | 'AGE_UNDER_60'
    | 'AGE_UNDER_65_PUBLIC'
    | 'NO_BASIC_PENSION_PUBLIC'
    | 'INVALID_PHONE'
    | 'MISSING_BIRTHDATE'
    | 'MISSING_ADDRESS'
    | 'CONCURRENT_WORK';
  severity: ValidationSeverity;
  message: string;
}

export interface ScoreBreakdown {
  ageScore: number;
  basicPensionScore: number;
  singleHouseholdScore: number;
  lowIncomeScore: number;
  newApplicantScore: number;
  certificateScore: number;
  interviewScore: number;
  total: number;
}

export interface RawRecord {
  [key: string]: string | number | boolean | null | undefined;
}

export interface ColumnMapping {
  name: string;
  birthDate: string;
  gender: string;
  phone: string;
  address: string;
  district: string;
  programType: string;
  desiredJob: string;
  basicPension: string;
  singleHousehold: string;
  lowIncome: string;
  newApplicant: string;
  certificate: string;
  interviewScore: string;
  concurrentWork: string;
  appliedAt: string;
  notes: string;
}

export type MappingFieldKey = keyof ColumnMapping;

export interface ApplicantRecord {
  id: string;
  rowIndex: number;
  name: string;
  rawBirthDate: string;
  birthDate: string; // YYYY-MM-DD or ''
  age: number | null;
  gender: '남' | '여' | '미상';
  rawPhone: string;
  phone: string; // 010-XXXX-XXXX or ''
  address: string;
  district: string; // 행정동/시군구 추출
  programType: ProgramType;
  rawProgramType: string;
  desiredJob: string;
  basicPension: boolean;
  singleHousehold: boolean;
  lowIncome: boolean; // 기초생활수급/차상위
  newApplicant: boolean; // 신규 참여
  certificate: string;
  interviewScore: number | null;
  concurrentWork: boolean; // 타일자리/중복참여 여부
  appliedAt: string; // YYYY-MM-DD
  notes: string;
  rawData: RawRecord;
  issues: ValidationIssue[];
  duplicateGroupId: string | null;
  scoreBreakdown: ScoreBreakdown;
  totalScore: number;
  programRank: number | null;
  autoStatus: SelectionStatus;
  manualStatus: SelectionStatus | null;
  finalStatus: SelectionStatus;
  wasNormalized: {
    phone: boolean;
    birthDate: boolean;
    district: boolean;
    programType: boolean;
  };
}

export interface ProgramQuotas {
  공익활동형: number;
  노인역량활용: number;
  공동체사업단: number;
  취업알선형: number;
  미분류: number;
}

export interface InterviewCriterion {
  id: string;
  label: string;
  desc: string;
  maxScore: number;
  gradeGuide: string;
}

export interface ScoringRubric {
  age80Plus: number;
  age75To79: number;
  age70To74: number;
  age65To69: number;
  ageUnder65: number;
  basicPension: number;
  singleHousehold: number;
  lowIncome: number;
  newApplicant: number;
  certificate: number;
  interviewMaxScore: number;
  interviewCriteria: InterviewCriterion[];
}

export interface DuplicateGroup {
  groupId: string;
  keyLabel: string;
  reason: string;
  records: ApplicantRecord[];
}

export interface AnalyticsSummary {
  totalCount: number;
  activeCount: number; // 중복 제외/부적격 제외한 실질 신청 건수
  validCount: number;
  issueCount: number;
  duplicateGroupCount: number;
  duplicateRecordCount: number;
  normalizedCount: number;
  averageAge: number;
  genderCounts: {
    남: number;
    여: number;
    미상: number;
  };
  programStats: Array<{
    program: ProgramType;
    count: number;
    quota: number;
    competitionRate: number;
    eligibleCount: number;
    selectedCount: number;
    waitlistCount: number;
    avgScore: number;
  }>;
  ageGroups: Array<{
    label: string;
    male: number;
    female: number;
    unknown: number;
    total: number;
  }>;
  districtStats: Array<{
    district: string;
    count: number;
    percentage: number;
  }>;
  desiredJobStats: Array<{
    job: string;
    program: ProgramType;
    count: number;
    percentage: number;
  }>;
  priorityStats: {
    basicPensionCount: number;
    basicPensionTargetCount: number;
    singleHouseholdCount: number;
    lowIncomeCount: number;
    newApplicantCount: number;
    certificateCount: number;
  };
  statusCounts: Record<SelectionStatus, number>;
}

export type WorkspaceTab = 'overview' | 'cleanup' | 'applicants' | 'rubric';
