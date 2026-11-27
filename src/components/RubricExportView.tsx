import React from 'react';
import { Download, FileSpreadsheet, Printer, RotateCcw } from 'lucide-react';
import {
  AnalyticsSummary,
  ApplicantRecord,
  ProgramQuotas,
  ProgramType,
  ScoringRubric,
} from '../types/applicant';
import {
  CHEONAN_CITY_QUOTAS,
  DEFAULT_QUOTAS,
  DEFAULT_RUBRIC,
} from '../utils/analyzer';
import {
  downloadTemplateExcel,
  exportCleanedCsv,
  exportOrganizedExcel,
} from '../utils/exporter';

interface RubricExportViewProps {
  quotas: ProgramQuotas;
  rubric: ScoringRubric;
  onChangeQuotas: (next: ProgramQuotas) => void;
  onChangeRubric: (next: ScoringRubric) => void;
  records: ApplicantRecord[];
  analytics: AnalyticsSummary;
}

type NumericRubricKey = Exclude<keyof ScoringRubric, 'interviewCriteria'>;

export const RubricExportView: React.FC<RubricExportViewProps> = ({
  quotas,
  rubric,
  onChangeQuotas,
  onChangeRubric,
  records,
  analytics,
}) => {
  const quotaFields: ProgramType[] = [
    '공익활동형',
    '노인역량활용',
    '공동체사업단',
    '취업알선형',
  ];

  const ageKeys: NumericRubricKey[] = [
    'age80Plus',
    'age75To79',
    'age70To74',
    'age65To69',
    'ageUnder65',
  ];

  const maxAgeScore = Math.max(
    rubric.age80Plus,
    rubric.age75To79,
    rubric.age70To74,
    rubric.age65To69,
    rubric.ageUnder65
  );
  const sharedBonusSum =
    rubric.singleHousehold + rubric.lowIncome + rubric.newApplicant;
  const docMaxWithoutPension = maxAgeScore + sharedBonusSum + rubric.certificate;
  const publicDocMax = docMaxWithoutPension + rubric.basicPension;
  const interviewTrackMax = docMaxWithoutPension + rubric.interviewMaxScore;
  const remainingPoints = Math.max(0, 100 - interviewTrackMax);

  const rubricFields: Array<{ key: NumericRubricKey; label: string; desc: string }> = [
    { key: 'age80Plus', label: '만 80세 이상', desc: '연령 구간 배점' },
    { key: 'age75To79', label: '만 75~79세', desc: '연령 구간 배점' },
    { key: 'age70To74', label: '만 70~74세', desc: '연령 구간 배점' },
    { key: 'age65To69', label: '만 65~69세', desc: '연령 구간 배점' },
    { key: 'ageUnder65', label: '만 65세 미만', desc: '연령 구간 배점' },
    { key: 'basicPension', label: '기초연금 수급', desc: '공익·취업 등 해당 유형 가점 (역량·공동체 미적용)' },
    { key: 'singleHousehold', label: '독거노인(1인가구)', desc: '세대유형 가점' },
    { key: 'lowIncome', label: '차상위·기초수급', desc: '저소득 취약계층 가점' },
    { key: 'newApplicant', label: '신규 참여자', desc: '전년도 미참여 우대' },
    { key: 'certificate', label: '관련 자격증·경력', desc: '자격·경력 보유 가점' },
  ];

  const handleNumericRubricChange = (key: NumericRubricKey, rawVal: number) => {
    const val = Math.max(0, rawVal || 0);
    const draft = { ...rubric, [key]: val };

    const draftMaxAge = Math.max(
      draft.age80Plus,
      draft.age75To79,
      draft.age70To74,
      draft.age65To69,
      draft.ageUnder65
    );
    const draftDocWithoutPension =
      draftMaxAge +
      draft.singleHousehold +
      draft.lowIncome +
      draft.newApplicant +
      draft.certificate;

    // 100점 초과 방지: 공익활동형(기초연금 포함) <= 100 및 역량·공동체(기초연금 제외 + 면접) <= 100
    if (key === 'basicPension') {
      if (draftDocWithoutPension + draft.basicPension > 100) {
        draft.basicPension = Math.max(0, 100 - draftDocWithoutPension);
      }
    } else {
      const trackExtraMax = Math.max(draft.basicPension, draft.interviewMaxScore);
      if (draftDocWithoutPension + trackExtraMax > 100) {
        if (ageKeys.includes(key)) {
          const otherDocs = draftDocWithoutPension - draftMaxAge;
          const allowedMaxAge = Math.max(0, 100 - otherDocs - trackExtraMax);
          draft[key] = Math.min(val, allowedMaxAge);
        } else {
          const otherSum = draftDocWithoutPension + trackExtraMax - draft[key];
          draft[key] = Math.max(0, Math.min(val, 100 - otherSum));
        }
      }
    }

    onChangeRubric(draft);
  };

  const handleInterviewCriterionChange = (criterionId: string, rawVal: number) => {
    const val = Math.max(0, rawVal || 0);
    const otherCriteriaSum = rubric.interviewCriteria
      .filter((c) => c.id !== criterionId)
      .reduce((s, c) => s + c.maxScore, 0);

    const maxAllowedForThis = Math.max(0, 100 - docMaxWithoutPension - otherCriteriaSum);
    const clamped = Math.min(val, maxAllowedForThis);

    const nextCriteria = rubric.interviewCriteria.map((c) =>
      c.id === criterionId ? { ...c, maxScore: clamped } : c
    );
    const nextInterviewMax = nextCriteria.reduce((s, c) => s + c.maxScore, 0);

    onChangeRubric({
      ...rubric,
      interviewCriteria: nextCriteria,
      interviewMaxScore: nextInterviewMax,
    });
  };

  const criterionBarColors = [
    'bg-[#1E3A5F]',
    'bg-blue-600',
    'bg-teal-600',
    'bg-slate-500',
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Program Quotas */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">사업유형별 모집 정원(TO)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                정원 변경 시 유형별 선발 유력 · 예비 대기 순위가 즉시 재계산됩니다.
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onChangeQuotas(DEFAULT_QUOTAS)}
                className="px-2 py-1 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded whitespace-nowrap"
              >
                시니어클럽 (1,492명)
              </button>
              <button
                type="button"
                onClick={() => onChangeQuotas(CHEONAN_CITY_QUOTAS)}
                className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded whitespace-nowrap"
              >
                천안시 전체 (5,802명)
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {quotaFields.map((prog) => {
              const stat = analytics.programStats.find((p) => p.program === prog);
              return (
                <div key={prog} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{prog}</div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      현재 유효 신청 {(stat?.count ?? 0).toLocaleString()}명 · 경쟁률{' '}
                      {quotas[prog] > 0
                        ? `${((stat?.count ?? 0) / quotas[prog]).toFixed(2)}:1`
                        : '-'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={99999}
                      value={quotas[prog]}
                      onChange={(e) =>
                        onChangeQuotas({
                          ...quotas,
                          [prog]: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-24 text-right font-mono tabular-nums text-sm border border-slate-300 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-[#1E3A5F]"
                    />
                    <span className="text-xs text-slate-500">명</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              모집 정원 합계 (천안시시니어클럽 1,492명 / 천안시 전체 5,802명)
            </span>
            <span className="font-mono tabular-nums font-bold text-[#1E3A5F]">
              {(
                quotas.공익활동형 +
                quotas.노인역량활용 +
                quotas.공동체사업단 +
                quotas.취업알선형
              ).toLocaleString()}
              명
            </span>
          </div>
        </section>

        {/* Scoring Rubric (100-Point Cap) */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                선발 배점 기준표 설정 (100점 만점 한도)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                서류 배점과 면접 배점의 합은 최대 100점을 초과하지 않도록 자동 제한됩니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeRubric(DEFAULT_RUBRIC)}
              className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>기본 배점(70+30) 복원</span>
            </button>
          </div>

          {/* 100-Point Allocation Visual Stacked Bar */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                역량·공동체 총점 기준 (기초연금 제외 서류 {docMaxWithoutPension}점 + 면접{' '}
                {rubric.interviewMaxScore}점)
              </span>
              <span className="font-mono tabular-nums font-bold text-[#1E3A5F]">
                합계 {interviewTrackMax} / 100점
                {remainingPoints > 0 ? ` (여분 ${remainingPoints}점)` : ''}
              </span>
            </div>

            <div
              className="w-full h-3.5 bg-slate-200 rounded-sm overflow-hidden flex"
              role="img"
              aria-label={`역량·공동체 총점 100점 중 연령 ${maxAgeScore}점, 우대가점 ${sharedBonusSum}점, 자격경력 ${rubric.certificate}점, 면접 ${rubric.interviewMaxScore}점`}
            >
              <div
                className="h-full bg-[#1E3A5F] transition-all"
                style={{ width: `${maxAgeScore}%` }}
                title={`연령 최대 ${maxAgeScore}점 (${maxAgeScore}%)`}
              />
              <div
                className="h-full bg-slate-600 transition-all"
                style={{ width: `${sharedBonusSum}%` }}
                title={`독거·저소득·신규 가점 ${sharedBonusSum}점 (${sharedBonusSum}%)`}
              />
              <div
                className="h-full bg-slate-400 transition-all"
                style={{ width: `${rubric.certificate}%` }}
                title={`자격·경력 ${rubric.certificate}점 (${rubric.certificate}%)`}
              />
              <div
                className="h-full bg-blue-600 transition-all"
                style={{ width: `${rubric.interviewMaxScore}%` }}
                title={`면접 평가 ${rubric.interviewMaxScore}점 (${rubric.interviewMaxScore}%)`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 tabular-nums">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-[#1E3A5F] rounded-xs inline-block" />
                  연령 최대 {maxAgeScore}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-slate-600 rounded-xs inline-block" />
                  독거·저소득·신규 {sharedBonusSum}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-slate-400 rounded-xs inline-block" />
                  자격·경력 {rubric.certificate}%
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700">
                  <span className="w-2.5 h-2.5 bg-blue-600 rounded-xs inline-block" />
                  면접(역량·공동체) {rubric.interviewMaxScore}%
                </span>
              </div>
              <span className="text-slate-500">
                공익활동형 등(기초연금 {rubric.basicPension}점 포함 · 면접 없음): 최대 {publicDocMax} / 100점
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
            {rubricFields.map((field) => (
              <div
                key={field.key}
                className="flex items-center justify-between gap-3 py-2 border-b border-slate-100"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-800">{field.label}</div>
                  <div className="text-[11px] text-slate-400">{field.desc}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={rubric[field.key]}
                    onChange={(e) =>
                      handleNumericRubricChange(field.key, parseInt(e.target.value, 10))
                    }
                    className="w-16 text-right font-mono tabular-nums text-xs border border-slate-300 rounded-md px-2 py-1.5 focus:outline-none focus:border-[#1E3A5F]"
                  />
                  <span className="text-xs text-slate-500">점</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Interview Evaluation Guide (노인역량활용 · 공동체사업단 면접 평가표 가이드) */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              면접 평가표 가이드 (노인역량활용 · 공동체사업단)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              각 면접 항목 배점을 조정하면 면접 최대 배점이 자동 반영되며, 서류+면접 합계는 100점을 넘지 않습니다.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-700 bg-slate-100 px-3 py-1.5 rounded-md">
            면접 배점 합계 <span className="font-bold text-[#1E3A5F]">{rubric.interviewMaxScore}점</span> / 잔여 한도{' '}
            {Math.max(0, 100 - docMaxWithoutPension)}점
          </div>
        </div>

        {/* Visual Proportion Bar of Interview Criteria */}
        <div className="space-y-2">
          <div className="w-full h-3 bg-slate-100 rounded-sm overflow-hidden flex">
            {rubric.interviewCriteria.map((c, idx) => {
              const pct =
                rubric.interviewMaxScore > 0
                  ? (c.maxScore / rubric.interviewMaxScore) * 100
                  : 0;
              return (
                <div
                  key={c.id}
                  className={`h-full transition-all ${
                    criterionBarColors[idx % criterionBarColors.length]
                  }`}
                  style={{ width: `${pct}%` }}
                  title={`${c.label}: ${c.maxScore}점 (${Math.round(pct)}%)`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-slate-600 tabular-nums">
            {rubric.interviewCriteria.map((c, idx) => {
              const shareOfInterview =
                rubric.interviewMaxScore > 0
                  ? Math.round((c.maxScore / rubric.interviewMaxScore) * 1000) / 10
                  : 0;
              return (
                <span key={c.id} className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-xs inline-block ${
                      criterionBarColors[idx % criterionBarColors.length]
                    }`}
                  />
                  <span>
                    {c.label} {c.maxScore}점 (면접 내 {shareOfInterview}%)
                  </span>
                </span>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-semibold">평가 항목</th>
                <th className="px-4 py-2.5 font-semibold">세부 평가 기준</th>
                <th className="px-4 py-2.5 font-semibold">척도 예시 (상·중·하)</th>
                <th className="px-4 py-2.5 font-semibold text-right">총점(100점) 비중</th>
                <th className="px-4 py-2.5 font-semibold text-right">배점 설정</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rubric.interviewCriteria.map((criterion, idx) => {
                const barPct =
                  rubric.interviewMaxScore > 0
                    ? Math.round((criterion.maxScore / rubric.interviewMaxScore) * 100)
                    : 0;
                return (
                  <tr key={criterion.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-xs inline-block ${
                            criterionBarColors[idx % criterionBarColors.length]
                          }`}
                        />
                        {criterion.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{criterion.desc}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {criterion.gradeGuide}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2 justify-end">
                        <div className="w-20 h-1.5 bg-slate-100 rounded-sm overflow-hidden">
                          <div
                            className={`h-full ${
                              criterionBarColors[idx % criterionBarColors.length]
                            }`}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums text-slate-700 w-10 text-right">
                          {criterion.maxScore}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={criterion.maxScore}
                          onChange={(e) =>
                            handleInterviewCriterionChange(
                              criterion.id,
                              parseInt(e.target.value, 10)
                            )
                          }
                          aria-label={`${criterion.label} 배점`}
                          className="w-16 text-right font-mono tabular-nums text-xs border border-slate-300 rounded-md px-2 py-1 focus:outline-none focus:border-[#1E3A5F]"
                        />
                        <span className="text-slate-500">점</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Export Center */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="mb-5">
          <h2 className="text-base font-bold text-slate-900">분석 및 정리 결과 내보내기</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            정제된 신청자 목록, 유형별 선발·예비 명단, 종합 통계 요약표를 즉시 파일로 내려받을 수 있습니다.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="border border-slate-200 rounded-md p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-slate-900">
                통합 분석 엑셀 통합문서 (.xlsx)
              </div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                4개 시트 구성: 종합분석요약 · 정제된_전체DB · 선발_대기_명단(점수순) · 중복_보완점검
              </p>
            </div>
            <button
              type="button"
              onClick={() => exportOrganizedExcel(records, analytics)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>통합 엑셀 다운로드</span>
            </button>
          </div>

          <div className="border border-slate-200 rounded-md p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-slate-900">
                정제된 전체 DB (.csv)
              </div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                UTF-8 BOM 인코딩으로 저장되어 한글 엑셀에서 글자 깨짐 없이 바로 열립니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() => exportCleanedCsv(records)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>정제 CSV 다운로드</span>
            </button>
          </div>

          <div className="border border-slate-200 rounded-md p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-slate-900">
                표준 입력 양식 · 인쇄 보고서
              </div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                향후 접수를 위한 빈 엑셀 표준 양식을 받거나 현재 분석 화면을 인쇄용 보고서로 출력합니다.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={downloadTemplateExcel}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                <span>표준 양식</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>화면 인쇄</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
