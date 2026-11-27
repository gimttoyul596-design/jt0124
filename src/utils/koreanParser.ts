import * as XLSX from 'xlsx';
import {
  ColumnMapping,
  MappingFieldKey,
  ProgramType,
  RawRecord,
} from '../types/applicant';

export interface ParsedSheetResult {
  fileName: string;
  sheetName: string;
  headers: string[];
  rows: RawRecord[];
  suggestedMapping: ColumnMapping;
}

const FIELD_SYNONYMS: Record<MappingFieldKey, string[]> = {
  name: ['성명', '이름', '신청자명', '대상자명', '참여자명', '성함', 'name'],
  birthDate: ['생년월일', '생일', '출생일', '주민번호앞자리', '주민등록번호', '연령', '나이', 'birth'],
  gender: ['성별', '남여', '남녀', 'gender', 'sex'],
  phone: ['연락처', '전화번호', '휴대폰', '휴대전화', '핸드폰', '모바일', 'tel', 'phone'],
  address: ['주소', '거주지', '도로명주소', '지번주소', '거주주소', '현주소', 'address'],
  district: ['행정동', '동', '읍면동', '거주동', '권역', '시군구', '지역', 'district'],
  programType: ['사업유형', '신청유형', '일자리유형', '유형', '사업구분', '참여유형', 'program'],
  desiredJob: ['희망사업', '희망직종', '희망사업명', '사업명', '신청사업', '직무', '희망분야'],
  basicPension: ['기초연금', '기초연금수급', '기초연금여부', '연금수급'],
  singleHousehold: ['독거', '독거여부', '독거노인', '1인가구', '세대유형', '가구형태'],
  lowIncome: ['기초생활', '차상위', '수급여부', '저소득', '소득구분', '취약계층', '수급자'],
  newApplicant: ['신규', '신규여부', '신규참여', '전년도참여', '참여경력', '신규구분'],
  certificate: ['자격증', '보유자격증', '면허', '특기사항', '경력사항', '경력'],
  interviewScore: ['면접점수', '면접', '면접평가', '면접배점', '면접합계', 'interview'],
  concurrentWork: ['중복참여', '타사업', '타일자리', '취업여부', '겸업'],
  appliedAt: ['신청일', '접수일', '신청일자', '접수일자', '등록일', '작성일'],
  notes: ['비고', '메모', '특이사항', '참고', '상담내용', 'notes'],
};

export const EMPTY_MAPPING: ColumnMapping = {
  name: '',
  birthDate: '',
  gender: '',
  phone: '',
  address: '',
  district: '',
  programType: '',
  desiredJob: '',
  basicPension: '',
  singleHousehold: '',
  lowIncome: '',
  newApplicant: '',
  certificate: '',
  interviewScore: '',
  concurrentWork: '',
  appliedAt: '',
  notes: '',
};

export const MAPPING_FIELD_LABELS: Array<{
  key: MappingFieldKey;
  label: string;
  required?: boolean;
  hint: string;
}> = [
  { key: 'name', label: '성명', required: true, hint: '신청자 이름' },
  { key: 'birthDate', label: '생년월일 / 나이', required: true, hint: 'YYYY-MM-DD, YYMMDD 또는 나이' },
  { key: 'gender', label: '성별', hint: '남/여 구분' },
  { key: 'phone', label: '연락처', hint: '휴대폰 또는 유선전화' },
  { key: 'address', label: '주소', hint: '거주지 전체 주소' },
  { key: 'district', label: '행정동/지역', hint: '없으면 주소에서 자동 추출' },
  { key: 'programType', label: '사업유형', required: true, hint: '공익활동/역량활용/공동체/취업알선' },
  { key: 'desiredJob', label: '희망사업명', hint: '세부 사업 또는 직종명' },
  { key: 'basicPension', label: '기초연금 수급', hint: 'Y/N, 수급/미수급 (역량·공동체 불필요)' },
  { key: 'singleHousehold', label: '독거 여부', hint: '독거/1인가구 여부' },
  { key: 'lowIncome', label: '차상위·수급자', hint: '기초생활·차상위 여부' },
  { key: 'newApplicant', label: '신규 참여 여부', hint: '신규/기존 참여자 구분' },
  { key: 'certificate', label: '자격증·경력', hint: '보유 자격 또는 관련 경력' },
  { key: 'interviewScore', label: '면접점수', hint: '역량활용·공동체 면접 점수' },
  { key: 'concurrentWork', label: '타사업 중복여부', hint: '타 일자리/생계급여 등' },
  { key: 'appliedAt', label: '신청(접수)일', hint: '접수 일자' },
  { key: 'notes', label: '비고·메모', hint: '기타 참고사항' },
];

export function autoDetectMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = { ...EMPTY_MAPPING };
  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    clean: h.replace(/\s+/g, '').toLowerCase(),
  }));

  const usedHeaders = new Set<string>();

  // Pass 1: exact match
  (Object.keys(FIELD_SYNONYMS) as MappingFieldKey[]).forEach((field) => {
    const synonyms = FIELD_SYNONYMS[field];
    for (const syn of synonyms) {
      const found = normalizedHeaders.find(
        (h) => !usedHeaders.has(h.raw) && h.clean === syn.toLowerCase()
      );
      if (found) {
        mapping[field] = found.raw;
        usedHeaders.add(found.raw);
        break;
      }
    }
  });

  // Pass 2: substring match
  (Object.keys(FIELD_SYNONYMS) as MappingFieldKey[]).forEach((field) => {
    if (mapping[field]) return;
    const synonyms = FIELD_SYNONYMS[field];
    for (const syn of synonyms) {
      const found = normalizedHeaders.find(
        (h) => !usedHeaders.has(h.raw) && h.clean.includes(syn.toLowerCase())
      );
      if (found) {
        mapping[field] = found.raw;
        usedHeaders.add(found.raw);
        break;
      }
    }
  });

  return mapping;
}

function decodeBufferSmart(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  // Check UTF-8 BOM
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes);
  }
  // Try strict UTF-8 first
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Fallback to EUC-KR (CP949) common in Korean Excel CSV exports
    try {
      return new TextDecoder('euc-kr').decode(bytes);
    } catch {
      return new TextDecoder('utf-8').decode(bytes);
    }
  }
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedSheetResult> {
  const buffer = await file.arrayBuffer();
  const isCsv = file.name.toLowerCase().endsWith('.csv');

  let workbook: XLSX.WorkBook;
  if (isCsv) {
    const text = decodeBufferSmart(buffer);
    workbook = XLSX.read(text, { type: 'string' });
  } else {
    workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  }

  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<(string | number | boolean | Date | null)[]>(
    worksheet,
    { header: 1, defval: '' }
  );

  // Find first non-empty row as header (skip title banner rows if any)
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(rawMatrix.length, 10); i++) {
    const nonEmptyCount = (rawMatrix[i] || []).filter((c) => String(c ?? '').trim() !== '').length;
    if (nonEmptyCount >= 3) {
      headerRowIdx = i;
      break;
    }
  }

  const rawHeaders = (rawMatrix[headerRowIdx] || []).map((h, idx) => {
    const trimmed = String(h ?? '').trim();
    return trimmed || `열_${idx + 1}`;
  });

  // Deduplicate header names
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((h) => {
    const count = seen.get(h) || 0;
    seen.set(h, count + 1);
    return count === 0 ? h : `${h}_${count + 1}`;
  });

  const rows: RawRecord[] = [];
  for (let r = headerRowIdx + 1; r < rawMatrix.length; r++) {
    const rowArr = rawMatrix[r];
    if (!rowArr) continue;
    const hasContent = rowArr.some((cell) => String(cell ?? '').trim() !== '');
    if (!hasContent) continue;

    const record: RawRecord = {};
    headers.forEach((header, idx) => {
      const val = rowArr[idx];
      if (val instanceof Date && !isNaN(val.getTime())) {
        const y = val.getFullYear();
        const m = String(val.getMonth() + 1).padStart(2, '0');
        const d = String(val.getDate()).padStart(2, '0');
        record[header] = `${y}-${m}-${d}`;
      } else {
        record[header] = val === null || val === undefined ? '' : String(val).trim();
      }
    });
    rows.push(record);
  }

  return {
    fileName: file.name,
    sheetName,
    headers,
    rows,
    suggestedMapping: autoDetectMapping(headers),
  };
}

export function normalizePhone(raw: string): { formatted: string; valid: boolean; changed: boolean } {
  const cleaned = raw.trim();
  if (!cleaned) return { formatted: '', valid: false, changed: false };
  const digits = cleaned.replace(/\D/g, '');
  // Handle Excel stripping leading 0 on 010 numbers (e.g., 1012345678)
  const fixedDigits = digits.length === 10 && digits.startsWith('10') ? `0${digits}` : digits;

  if (fixedDigits.length === 11 && fixedDigits.startsWith('01')) {
    const formatted = `${fixedDigits.slice(0, 3)}-${fixedDigits.slice(3, 7)}-${fixedDigits.slice(7)}`;
    return { formatted, valid: true, changed: formatted !== cleaned };
  }
  if (fixedDigits.length === 10 && fixedDigits.startsWith('02')) {
    const formatted = `${fixedDigits.slice(0, 2)}-${fixedDigits.slice(2, 6)}-${fixedDigits.slice(6)}`;
    return { formatted, valid: true, changed: formatted !== cleaned };
  }
  if (fixedDigits.length === 9 && fixedDigits.startsWith('02')) {
    const formatted = `${fixedDigits.slice(0, 2)}-${fixedDigits.slice(2, 5)}-${fixedDigits.slice(5)}`;
    return { formatted, valid: true, changed: formatted !== cleaned };
  }
  if (fixedDigits.length === 10 && fixedDigits.startsWith('0')) {
    const formatted = `${fixedDigits.slice(0, 3)}-${fixedDigits.slice(3, 6)}-${fixedDigits.slice(6)}`;
    return { formatted, valid: true, changed: formatted !== cleaned };
  }
  if (fixedDigits.length === 11 && fixedDigits.startsWith('0')) {
    const formatted = `${fixedDigits.slice(0, 3)}-${fixedDigits.slice(3, 7)}-${fixedDigits.slice(7)}`;
    return { formatted, valid: true, changed: formatted !== cleaned };
  }

  return { formatted: cleaned, valid: false, changed: false };
}

export function normalizeBirthDateAndAge(
  raw: string,
  referenceDate: Date = new Date()
): { birthDate: string; age: number | null; changed: boolean } {
  const cleaned = raw.trim();
  if (!cleaned) return { birthDate: '', age: null, changed: false };

  // If pure 2-digit or 3-digit age like "74" or "74세"
  const ageOnlyMatch = cleaned.match(/^(?:만\s*)?(\d{2,3})\s*세?$/);
  if (ageOnlyMatch) {
    const ageVal = parseInt(ageOnlyMatch[1], 10);
    if (ageVal >= 40 && ageVal <= 115) {
      const approxYear = referenceDate.getFullYear() - ageVal;
      return { birthDate: `${approxYear}-01-01`, age: ageVal, changed: true };
    }
  }

  // Excel serial date check (e.g. 20123)
  if (/^\d{5}$/.test(cleaned)) {
    const serial = parseInt(cleaned, 10);
    if (serial > 5000 && serial < 45000) {
      const utcDays = serial - 25569;
      const date = new Date(utcDays * 86400 * 1000);
      if (!isNaN(date.getTime())) {
        const y = date.getUTCFullYear();
        const m = String(date.getUTCMonth() + 1).padStart(2, '0');
        const d = String(date.getUTCDate()).padStart(2, '0');
        const iso = `${y}-${m}-${d}`;
        return { birthDate: iso, age: calcKoreanLegalAge(y, date.getUTCMonth() + 1, date.getUTCDate(), referenceDate), changed: true };
      }
    }
  }

  // Resident ID prefix like 540312-1****** or 540312
  const rrnMatch = cleaned.match(/^(\d{2})(\d{2})(\d{2})(?:[-\s]*([1-4]))?/);
  if (rrnMatch && !/^(19|20)\d{2}/.test(cleaned)) {
    const yy = parseInt(rrnMatch[1], 10);
    const mm = parseInt(rrnMatch[2], 10);
    const dd = parseInt(rrnMatch[3], 10);
    const genderDigit = rrnMatch[4];
    let fullYear: number;
    if (genderDigit === '3' || genderDigit === '4') {
      fullYear = 2000 + yy;
    } else {
      fullYear = yy <= 25 ? 2000 + yy : 1900 + yy;
    }
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      const iso = `${fullYear}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
      return {
        birthDate: iso,
        age: calcKoreanLegalAge(fullYear, mm, dd, referenceDate),
        changed: iso !== cleaned,
      };
    }
  }

  // Standard YYYY-MM-DD / YYYY.MM.DD / YYYY/MM/DD / YYYYMMDD / YYYY년 MM월 DD일
  const fullMatch = cleaned.match(/(\d{4})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})/);
  if (fullMatch) {
    const y = parseInt(fullMatch[1], 10);
    const m = parseInt(fullMatch[2], 10);
    const d = parseInt(fullMatch[3], 10);
    if (y >= 1900 && y <= referenceDate.getFullYear() && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return { birthDate: iso, age: calcKoreanLegalAge(y, m, d, referenceDate), changed: iso !== cleaned };
    }
  }

  const compactMatch = cleaned.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compactMatch) {
    const y = parseInt(compactMatch[1], 10);
    const m = parseInt(compactMatch[2], 10);
    const d = parseInt(compactMatch[3], 10);
    if (y >= 1900 && y <= referenceDate.getFullYear() && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return { birthDate: iso, age: calcKoreanLegalAge(y, m, d, referenceDate), changed: iso !== cleaned };
    }
  }

  return { birthDate: '', age: null, changed: false };
}

function calcKoreanLegalAge(year: number, month: number, day: number, ref: Date): number {
  let age = ref.getFullYear() - year;
  const refMonth = ref.getMonth() + 1;
  const refDay = ref.getDate();
  if (refMonth < month || (refMonth === month && refDay < day)) {
    age -= 1;
  }
  return age;
}

export function normalizeGender(raw: string, rawBirth?: string): '남' | '여' | '미상' {
  const s = raw.trim().toLowerCase();
  if (s === '남' || s === '남자' || s === '남성' || s === 'm' || s === 'male' || s === '1' || s === '3') {
    return '남';
  }
  if (s === '여' || s === '여자' || s === '여성' || s === 'f' || s === 'female' || s === '2' || s === '4') {
    return '여';
  }
  // Check RRN gender digit if birthDate contains it
  if (rawBirth) {
    const rrn = rawBirth.trim().match(/^\d{6}[-\s]*([1-4])/);
    if (rrn) {
      return rrn[1] === '1' || rrn[1] === '3' ? '남' : '여';
    }
  }
  return '미상';
}

export function normalizeProgramType(raw: string): { program: ProgramType; changed: boolean } {
  const s = raw.replace(/\s+/g, '').toLowerCase();
  if (!s) return { program: '미분류', changed: false };

  if (s.includes('공익') || s.includes('노인공익')) {
    return { program: '공익활동형', changed: raw.trim() !== '공익활동형' };
  }
  if (s.includes('사회서비스') || s.includes('역량활용') || s.includes('노인역량')) {
    return { program: '노인역량활용', changed: raw.trim() !== '노인역량활용' };
  }
  if (s.includes('시장') || s.includes('공동체') || s.includes('제조') || s.includes('매장')) {
    return { program: '공동체사업단', changed: raw.trim() !== '공동체사업단' };
  }
  if (s.includes('취업알선') || s.includes('민간') || s.includes('알선') || s.includes('시니어인턴')) {
    return { program: '취업알선형', changed: raw.trim() !== '취업알선형' };
  }

  return { program: '미분류', changed: false };
}

export function extractDistrict(address: string, explicitDistrict?: string): { district: string; extracted: boolean } {
  const explicit = (explicitDistrict || '').trim();
  if (explicit) return { district: explicit, extracted: false };
  const addr = address.trim();
  if (!addr) return { district: '미확인', extracted: false };

  // Look for parenthesized dong first e.g. "(서교동)" or "(합정동, 아파트)"
  const parenDong = addr.match(/\(([가-힣0-9]+(?:동|읍|면))(?:\s*,|\))/);
  if (parenDong) {
    return { district: parenDong[1], extracted: true };
  }

  // Match 행정동 / 법정동 / 읍 / 면
  const dongMatch = addr.match(/\s([가-힣0-9]{1,8}(?:제?\d{1,2})?(?:동|읍|면))(?:\s|$|\d)/);
  if (dongMatch) {
    return { district: dongMatch[1], extracted: true };
  }

  // Fallback: match 구/군
  const guMatch = addr.match(/([가-힣]{1,6}(?:구|군|시))/);
  if (guMatch) {
    return { district: guMatch[1], extracted: true };
  }

  return { district: '미확인', extracted: false };
}

export function parseBooleanFlag(raw: string, positiveKeywords: string[] = []): boolean {
  const s = raw.trim().toLowerCase();
  if (!s) return false;
  if (['미수급', '미해당', '아니오', '아님', '해당없음', '없음', '기존', '재참여', 'n', 'no', 'false', '0', 'x'].some((neg) => s === neg || s.startsWith(neg))) {
    return false;
  }
  if (['y', 'yes', 'true', '1', 'o', '○', '해당', '수급', '여', '있음', '유', '대상'].includes(s)) {
    return true;
  }
  return positiveKeywords.some((kw) => s.includes(kw));
}

export function normalizeAppliedDate(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  const match = s.match(/(\d{4})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})/);
  if (match) {
    return `${match[1]}-${String(match[2]).padStart(2, '0')}-${String(match[3]).padStart(2, '0')}`;
  }
  const compact = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) {
    return `${compact[1]}-${compact[2]}-${compact[3]}`;
  }
  return s;
}

export function parseNumericScore(raw: string): number | null {
  const s = raw.replace(/점/g, '').trim();
  if (!s) return null;
  const num = Number(s);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 10) / 10;
}
