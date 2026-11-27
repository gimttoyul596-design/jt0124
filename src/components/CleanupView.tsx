import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, CopyCheck, Wrench } from 'lucide-react';
import {
  ApplicantRecord,
  DuplicateGroup,
  SelectionStatus,
} from '../types/applicant';
import { extractDuplicateGroups } from '../utils/analyzer';

interface CleanupViewProps {
  records: ApplicantRecord[];
  onResolveDuplicateGroup: (groupId: string, keepRecordId: string) => void;
  onAutoResolveAllDuplicates: () => void;
  onUpdateStatus: (id: string, status: SelectionStatus | null) => void;
  onSelectApplicant: (id: string) => void;
}

export const CleanupView: React.FC<CleanupViewProps> = ({
  records,
  onResolveDuplicateGroup,
  onAutoResolveAllDuplicates,
  onUpdateStatus,
  onSelectApplicant,
}) => {
  const [subFilter, setSubFilter] = useState<'all' | 'duplicates' | 'eligibility' | 'format'>('all');
  const [issueLimit, setIssueLimit] = useState<number>(60);

  const duplicateGroups: DuplicateGroup[] = extractDuplicateGroups(records);
  const unresolvedDupGroups = duplicateGroups.filter(
    (g) => g.records.filter((r) => r.finalStatus !== '중복 제외').length > 1
  );

  const issueRecords = records.filter((r) => r.issues.length > 0);
  const eligibilityIssueRecords = issueRecords.filter((r) =>
    r.issues.some((i) =>
      ['AGE_UNDER_60', 'AGE_UNDER_65_PUBLIC', 'NO_BASIC_PENSION_PUBLIC', 'CONCURRENT_WORK'].includes(
        i.code
      )
    )
  );
  const formatIssueRecords = issueRecords.filter((r) =>
    r.issues.some((i) =>
      ['INVALID_PHONE', 'MISSING_BIRTHDATE', 'MISSING_ADDRESS'].includes(i.code)
    )
  );

  const normalizedPhoneCount = records.filter((r) => r.wasNormalized.phone).length;
  const normalizedBirthCount = records.filter((r) => r.wasNormalized.birthDate).length;
  const normalizedDistrictCount = records.filter((r) => r.wasNormalized.district).length;
  const normalizedProgramCount = records.filter((r) => r.wasNormalized.programType).length;

  return (
    <div className="space-y-6">
      {/* Automatic Normalization Summary */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">자동 데이터 표준화 결과</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              불러온 원본 데이터의 불규칙한 형식을 행정 표준 포맷으로 자동 통일했습니다.
            </p>
          </div>
          <div className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1.5 whitespace-nowrap">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>자동 표준화 적용 완료</span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4">
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">연락처 하이픈(-) 통일</div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
              {normalizedPhoneCount}건
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">010XXXXXXXX → 010-XXXX-XXXX</div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">생년월일 · 만 나이 계산</div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
              {normalizedBirthCount}건
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">YYMMDD / 점 구분 → YYYY-MM-DD</div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">주소 내 행정동 추출</div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
              {normalizedDistrictCount}건
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">도로명/지번 주소 → 동·읍·면 분류</div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">사업유형 명칭 현행화</div>
            <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
              {normalizedProgramCount}건
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">구 사회서비스형·시장형 → 현행 유형</div>
          </div>
        </div>
      </section>

      {/* Sub-filter Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setSubFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              subFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            전체 점검 ({issueRecords.length})
          </button>
          <button
            type="button"
            onClick={() => setSubFilter('duplicates')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              subFilter === 'duplicates'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            중복 의심 ({duplicateGroups.length}그룹)
          </button>
          <button
            type="button"
            onClick={() => setSubFilter('eligibility')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              subFilter === 'eligibility'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            연령·자격 확인 ({eligibilityIssueRecords.length})
          </button>
          <button
            type="button"
            onClick={() => setSubFilter('format')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              subFilter === 'format'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            누락·형식 오류 ({formatIssueRecords.length})
          </button>
        </div>

        {unresolvedDupGroups.length > 0 && (
          <button
            type="button"
            onClick={onAutoResolveAllDuplicates}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
          >
            <CopyCheck className="w-3.5 h-3.5" />
            <span>미정리 중복 {unresolvedDupGroups.length}건 최신 접수 기준으로 일괄 정리</span>
          </button>
        )}
      </div>

      {/* Duplicate Groups Section */}
      {(subFilter === 'all' || subFilter === 'duplicates') && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                중복 신청 의심 내역 ({duplicateGroups.length}그룹)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                동일인의 복수 신청 건을 비교하여 남길 1건을 선택하고 나머지는 &apos;중복 제외&apos; 처리합니다.
              </p>
            </div>
          </div>

          {duplicateGroups.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-md">
              중복 신청 의심 건이 발견되지 않았습니다.
            </div>
          ) : (
            <div className="space-y-4">
              {duplicateGroups.map((group) => {
                const activeInGroup = group.records.filter(
                  (r) => r.finalStatus !== '중복 제외'
                );
                const resolved = activeInGroup.length <= 1;
                return (
                  <div
                    key={group.groupId}
                    className="border border-slate-200 rounded-md overflow-hidden"
                  >
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{group.keyLabel}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600">{group.reason}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          {group.records.length}건
                        </span>
                      </div>
                      <span
                        className={`font-semibold ${
                          resolved ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {resolved ? '정리 완료' : '선택 필요'}
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {group.records.map((rec) => {
                        const isExcluded = rec.finalStatus === '중복 제외';
                        return (
                          <div
                            key={rec.id}
                            className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                              isExcluded ? 'bg-slate-50/70 text-slate-400' : 'bg-white'
                            }`}
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-slate-500">#{rec.rowIndex}</span>
                                <span
                                  className={`font-semibold ${
                                    isExcluded ? 'line-through text-slate-400' : 'text-slate-900'
                                  }`}
                                >
                                  {rec.programType}
                                </span>
                                <span className="text-slate-400">·</span>
                                <span className="truncate">{rec.desiredJob || '희망사업 미기재'}</span>
                                <span className="text-slate-400">·</span>
                                <span className="font-mono tabular-nums">
                                  접수 {rec.appliedAt || '미상'}
                                </span>
                              </div>
                              <div className="text-slate-500 font-mono tabular-nums">
                                연락처 {rec.phone || '-'} · 주소 {rec.address || '-'}
                                {rec.notes ? ` · 메모: ${rec.notes}` : ''}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {isExcluded ? (
                                <button
                                  type="button"
                                  onClick={() => onUpdateStatus(rec.id, null)}
                                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
                                >
                                  제외 해제
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onResolveDuplicateGroup(group.groupId, rec.id)}
                                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded hover:bg-[#162C49] whitespace-nowrap"
                                >
                                  이 건만 유지하기
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Eligibility & Format Issue Queue */}
      {(subFilter === 'all' || subFilter === 'eligibility' || subFilter === 'format') && (
        <section className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900">자격 요건 · 데이터 누락 점검 목록</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              행을 클릭하면 우측 상세 패널에서 생년월일·연락처·사업유형을 즉시 수정하거나 판정 상태를 변경할 수 있습니다.
            </p>
          </div>

          {(() => {
            const list =
              subFilter === 'eligibility'
                ? eligibilityIssueRecords
                : subFilter === 'format'
                ? formatIssueRecords
                : issueRecords.filter(
                    (r) =>
                      !r.issues.every((i) => i.code === 'DUPLICATE_APPLICANT')
                  );

            if (list.length === 0) {
              return (
                <div className="py-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-md">
                  해당 범주에서 점검이 필요한 신청 건이 없습니다.
                </div>
              );
            }

            return (
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">연번</th>
                      <th className="px-3 py-2.5 font-semibold">성명</th>
                      <th className="px-3 py-2.5 font-semibold">만나이</th>
                      <th className="px-3 py-2.5 font-semibold">신청유형</th>
                      <th className="px-3 py-2.5 font-semibold">연락처</th>
                      <th className="px-3 py-2.5 font-semibold">점검 사유</th>
                      <th className="px-3 py-2.5 font-semibold">현재 판정</th>
                      <th className="px-3 py-2.5 font-semibold text-right">조치</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {list.slice(0, issueLimit).map((rec) => {
                      const hasError = rec.issues.some((i) => i.severity === 'error');
                      return (
                        <tr
                          key={rec.id}
                          onClick={() => onSelectApplicant(rec.id)}
                          className="hover:bg-slate-50 cursor-pointer transition-colors"
                        >
                          <td className="px-3 py-2.5 font-mono tabular-nums text-slate-500">
                            {rec.rowIndex}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                            {rec.name}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {rec.age !== null ? `만 ${rec.age}세` : '미상'}
                          </td>
                          <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">
                            {rec.programType}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {rec.phone || '미기재'}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-start gap-1.5">
                              <AlertTriangle
                                className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                  hasError ? 'text-red-600' : 'text-amber-600'
                                }`}
                              />
                              <span className="text-slate-700">
                                {rec.issues.map((i) => i.message).join(' / ')}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-semibold whitespace-nowrap text-slate-800">
                            {rec.finalStatus}
                          </td>
                          <td
                            className="px-3 py-2.5 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => onSelectApplicant(rec.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
                            >
                              <Wrench className="w-3 h-3" />
                              <span>수정</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {list.length > issueLimit && (
                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
                    <span className="text-slate-500 tabular-nums">
                      총 {list.length.toLocaleString()}건 중 {issueLimit.toLocaleString()}건 표시 중
                    </span>
                    <button
                      type="button"
                      onClick={() => setIssueLimit((prev) => prev + 100)}
                      className="px-3 py-1.5 font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
                    >
                      100건 더 보기
                    </button>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}
    </div>
  );
};
