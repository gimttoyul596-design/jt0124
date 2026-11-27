import React, { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import {
  ApplicantRecord,
  ProgramType,
  SelectionStatus,
} from '../types/applicant';
import {
  isBasicPensionRequired,
  isInterviewProgram,
  PROGRAM_TYPES,
} from '../utils/analyzer';

interface ApplicantDrawerProps {
  applicant: ApplicantRecord | null;
  interviewMaxScore: number;
  onClose: () => void;
  onSaveApplicant: (
    id: string,
    updates: {
      phone: string;
      birthDate: string;
      programType: ProgramType;
      desiredJob: string;
      basicPension: boolean;
      singleHousehold: boolean;
      lowIncome: boolean;
      newApplicant: boolean;
      interviewScore: number | null;
      concurrentWork: boolean;
      notes: string;
      manualStatus: SelectionStatus | null;
    }
  ) => void;
}

const MANUAL_STATUS_CHOICES: Array<{ label: string; value: SelectionStatus | '' }> = [
  { label: '자동 산정 기준 따름', value: '' },
  { label: '선발 확정', value: '선발 확정' },
  { label: '선발 유력', value: '선발 유력' },
  { label: '예비 대기', value: '예비 대기' },
  { label: '보완 필요', value: '보완 필요' },
  { label: '중복 제외', value: '중복 제외' },
  { label: '부적격', value: '부적격' },
];

export const ApplicantDrawer: React.FC<ApplicantDrawerProps> = ({
  applicant,
  interviewMaxScore,
  onClose,
  onSaveApplicant,
}) => {
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [programType, setProgramType] = useState<ProgramType>('공익활동형');
  const [desiredJob, setDesiredJob] = useState('');
  const [basicPension, setBasicPension] = useState(false);
  const [singleHousehold, setSingleHousehold] = useState(false);
  const [lowIncome, setLowIncome] = useState(false);
  const [newApplicant, setNewApplicant] = useState(false);
  const [interviewScoreInput, setInterviewScoreInput] = useState('');
  const [concurrentWork, setConcurrentWork] = useState(false);
  const [notes, setNotes] = useState('');
  const [manualStatus, setManualStatus] = useState<SelectionStatus | ''>('');

  useEffect(() => {
    if (!applicant) return;
    setPhone(applicant.phone || applicant.rawPhone);
    setBirthDate(applicant.birthDate || applicant.rawBirthDate);
    setProgramType(applicant.programType);
    setDesiredJob(applicant.desiredJob);
    setBasicPension(applicant.basicPension);
    setSingleHousehold(applicant.singleHousehold);
    setLowIncome(applicant.lowIncome);
    setNewApplicant(applicant.newApplicant);
    setInterviewScoreInput(
      applicant.interviewScore !== null ? String(applicant.interviewScore) : ''
    );
    setConcurrentWork(applicant.concurrentWork);
    setNotes(applicant.notes);
    setManualStatus(applicant.manualStatus || '');
  }, [applicant]);

  if (!applicant) return null;

  const interviewApplicable = isInterviewProgram(programType);
  const basicPensionApplicable = isBasicPensionRequired(programType);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = interviewScoreInput.trim();
    const parsedInterview =
      trimmed === '' || !Number.isFinite(Number(trimmed))
        ? null
        : Math.min(interviewMaxScore, Math.max(0, Math.round(Number(trimmed) * 10) / 10));

    onSaveApplicant(applicant.id, {
      phone,
      birthDate,
      programType,
      desiredJob,
      basicPension: basicPensionApplicable ? basicPension : false,
      singleHousehold,
      lowIncome,
      newApplicant,
      interviewScore: interviewApplicable ? parsedInterview : null,
      concurrentWork,
      notes,
      manualStatus: manualStatus === '' ? null : manualStatus,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/35 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`${applicant.name} 상세 정보`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="text-xs font-mono text-slate-500">
              연번 #{applicant.rowIndex} · 접수일 {applicant.appliedAt || '미상'}
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">
              {applicant.name} ({applicant.gender},{' '}
              {applicant.age !== null ? `만 ${applicant.age}세` : '연령 미상'})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
            aria-label="상세 패널 닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Validation Issues */}
          {applicant.issues.length > 0 && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-md space-y-1.5">
              <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <span>행정 점검 알림 ({applicant.issues.length}건)</span>
              </div>
              <ul className="text-xs text-amber-800 space-y-1 pl-5 list-disc">
                {applicant.issues.map((issue, idx) => (
                  <li key={idx}>{issue.message}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Score Breakdown */}
          <div className="border border-slate-200 rounded-md p-4 bg-slate-50/60">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200">
              <span className="text-xs font-semibold text-slate-700">선발 점수 산정 내역</span>
              <span className="text-sm font-bold font-mono tabular-nums text-[#1E3A5F]">
                총 {applicant.totalScore}점
                {applicant.programRank !== null ? ` · 유형 내 ${applicant.programRank}위` : ''}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-3 text-xs tabular-nums">
              <div>
                <div className="text-slate-500">연령</div>
                <div className="font-mono font-semibold text-slate-900">
                  {applicant.scoreBreakdown.ageScore}점
                </div>
              </div>
              <div>
                <div className="text-slate-500">기초연금</div>
                <div className="font-mono font-semibold text-slate-900">
                  {isBasicPensionRequired(applicant.programType) ? (
                    `${applicant.scoreBreakdown.basicPensionScore}점`
                  ) : (
                    <span className="text-slate-400">해당없음</span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-slate-500">독거가구</div>
                <div className="font-mono font-semibold text-slate-900">
                  {applicant.scoreBreakdown.singleHouseholdScore}점
                </div>
              </div>
              <div>
                <div className="text-slate-500">저소득·차상위</div>
                <div className="font-mono font-semibold text-slate-900">
                  {applicant.scoreBreakdown.lowIncomeScore}점
                </div>
              </div>
              <div>
                <div className="text-slate-500">신규참여</div>
                <div className="font-mono font-semibold text-slate-900">
                  {applicant.scoreBreakdown.newApplicantScore}점
                </div>
              </div>
              <div>
                <div className="text-slate-500">자격·경력</div>
                <div className="font-mono font-semibold text-slate-900">
                  {applicant.scoreBreakdown.certificateScore}점
                </div>
              </div>
              <div>
                <div className="text-slate-500">면접점수</div>
                <div className="font-mono font-semibold text-[#1E3A5F]">
                  {isInterviewProgram(applicant.programType)
                    ? applicant.interviewScore !== null
                      ? `${applicant.scoreBreakdown.interviewScore}점`
                      : '미입력(0점)'
                    : '해당없음'}
                </div>
              </div>
            </div>
          </div>

          {/* Editable Fields */}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  생년월일 (YYYY-MM-DD)
                </label>
                <input
                  type="text"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full text-xs font-mono border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  연락처
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full text-xs font-mono border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  사업유형
                </label>
                <select
                  value={programType}
                  onChange={(e) => setProgramType(e.target.value as ProgramType)}
                  className="w-full text-xs border border-slate-300 rounded-md px-3 py-2 bg-white focus:outline-none focus:border-[#1E3A5F]"
                >
                  {PROGRAM_TYPES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  희망사업명
                </label>
                <input
                  type="text"
                  value={desiredJob}
                  onChange={(e) => setDesiredJob(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 mb-1">
                면접점수 (노인역량활용 · 공동체사업단 대상, 최대 {interviewMaxScore}점)
              </div>
              {interviewApplicable ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={interviewMaxScore}
                    step="0.5"
                    value={interviewScoreInput}
                    onChange={(e) => setInterviewScoreInput(e.target.value)}
                    placeholder={`0 ~ ${interviewMaxScore}`}
                    className="w-32 text-xs font-mono tabular-nums border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-[#1E3A5F]"
                  />
                  <span className="text-xs text-slate-500">
                    점 (미입력 시 0점으로 산정)
                  </span>
                </div>
              ) : (
                <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
                  {programType}은 서류 기준 선발 유형으로 면접점수가 합산되지 않습니다.
                </div>
              )}
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 mb-1">거주지 주소</div>
              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
                {applicant.address || '미기재'} (추출 행정동: {applicant.district})
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2">
                자격 및 가점 요건 체크
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label
                  className={`flex items-center gap-2 ${
                    basicPensionApplicable ? 'cursor-pointer' : 'cursor-not-allowed text-slate-400'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={basicPensionApplicable ? basicPension : false}
                    disabled={!basicPensionApplicable}
                    onChange={(e) => setBasicPension(e.target.checked)}
                    className="rounded border-slate-300 accent-[#1E3A5F] disabled:opacity-50"
                  />
                  <span>
                    기초연금 수급
                    {!basicPensionApplicable && ' (역량·공동체 불필요)'}
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={singleHousehold}
                    onChange={(e) => setSingleHousehold(e.target.checked)}
                    className="rounded border-slate-300 accent-[#1E3A5F]"
                  />
                  <span>독거노인(1인가구)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lowIncome}
                    onChange={(e) => setLowIncome(e.target.checked)}
                    className="rounded border-slate-300 accent-[#1E3A5F]"
                  />
                  <span>차상위·기초수급</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newApplicant}
                    onChange={(e) => setNewApplicant(e.target.checked)}
                    className="rounded border-slate-300 accent-[#1E3A5F]"
                  />
                  <span>신규 참여자</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer col-span-2 text-red-700">
                  <input
                    type="checkbox"
                    checked={concurrentWork}
                    onChange={(e) => setConcurrentWork(e.target.checked)}
                    className="rounded border-slate-300 accent-red-600"
                  />
                  <span>타 일자리 또는 생계급여 중복참여 확인됨</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                선발 판정 상태 지정
              </label>
              <select
                value={manualStatus}
                onChange={(e) => setManualStatus(e.target.value as SelectionStatus | '')}
                className="w-full text-xs border border-slate-300 rounded-md px-3 py-2 bg-white focus:outline-none focus:border-[#1E3A5F]"
              >
                {MANUAL_STATUS_CHOICES.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                    {opt.value === '' ? ` (현재 자동판정: ${applicant.autoStatus})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                관리자 상담·확인 메모
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="전화 확인 결과, 서류 보완 안내 등 메모 입력"
                className="w-full text-xs border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
          </div>
        </form>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100"
          >
            취소
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
          >
            수정사항 저장 및 재산정
          </button>
        </div>
      </div>
    </div>
  );
};
