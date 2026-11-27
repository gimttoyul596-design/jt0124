import React, { useState } from 'react';
import { ArrowRight, FileText } from 'lucide-react';
import { AnalyticsSummary, ProgramType, WorkspaceTab } from '../types/applicant';
import {
  AgeDistributionChart,
  DistrictSupportChart,
  PreferredJobsChart,
} from './charts/SeniorDashboardCharts';
import { ReportModal } from './ReportModal';

interface OverviewViewProps {
  analytics: AnalyticsSummary;
  datasetName?: string;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onFilterByProgram: (program: ProgramType) => void;
  onFilterByDistrict: (district: string) => void;
  onFilterByJob: (job: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  analytics,
  datasetName,
  onNavigateTab,
  onFilterByProgram,
  onFilterByDistrict,
  onFilterByJob,
}) => {
  const [ageStacked, setAgeStacked] = useState<boolean>(true);
  const [jobChartMode, setJobChartMode] = useState<'jobs' | 'programs'>('jobs');
  const [isReportOpen, setIsReportOpen] = useState<boolean>(false);

  const totalQuota = analytics.programStats.reduce((s, p) => s + p.quota, 0);
  const overallCompRate =
    totalQuota > 0 ? Math.round((analytics.activeCount / totalQuota) * 100) / 100 : 0;

  return (
    <div className="space-y-6">
      {/* Overview Header Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">신청 DB 종합 통계 대시보드</h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            유효 신청자 {analytics.activeCount.toLocaleString()}명 · 모집정원{' '}
            {totalQuota.toLocaleString()}명 · 평균 경쟁률 {overallCompRate}:1
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsReportOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>보고서 생성 (PDF · 이미지)</span>
        </button>
      </div>

      {/* 5-Column KPI Strip */}
      <section
        aria-label="핵심 신청 지표"
        className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
      >
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">실질 신청자 (중복 제외)</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {analytics.activeCount.toLocaleString()}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              / 총 접수 {analytics.totalCount}건
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            모집정원 {totalQuota}명 대비 {overallCompRate}:1
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">평균 연령 · 성비</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              만 {analytics.averageAge}세
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            여성 {analytics.genderCounts.여}명 · 남성 {analytics.genderCounts.남}명
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">선발 유력 · 확정</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-[#1E3A5F]">
              {(
                analytics.statusCounts['선발 확정'] +
                analytics.statusCounts['선발 유력']
              ).toLocaleString()}
              명
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            예비 대기 {analytics.statusCounts['예비 대기']}명
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">중복 · 자격 점검 대상</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold font-mono tabular-nums ${
                analytics.issueCount > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {analytics.issueCount}건
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            중복 의심 {analytics.duplicateGroupCount}그룹 · 자동정제 {analytics.normalizedCount}건
          </div>
        </div>

        <div className="p-5 col-span-2 lg:col-span-1">
          <div className="text-xs font-medium text-slate-500">취약계층 · 기초연금</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {analytics.priorityStats.basicPensionTargetCount > 0
                ? Math.round(
                    (analytics.priorityStats.basicPensionCount /
                      analytics.priorityStats.basicPensionTargetCount) *
                      100
                  )
                : 0}
              %
            </span>
            <span className="text-xs text-slate-500">기초연금 (공익 등)</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            독거 {analytics.priorityStats.singleHouseholdCount}명 · 저소득{' '}
            {analytics.priorityStats.lowIncomeCount}명
          </div>
        </div>
      </section>

      {/* Primary Chart.js Row: Age Distribution & Preferred Jobs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">신청자 연령대별 · 성별 분포</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                만 나이 기준 연령대 구간별 여성·남성 신청 인원 분포
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setAgeStacked(true)}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  ageStacked
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                성별 누적
              </button>
              <button
                type="button"
                onClick={() => setAgeStacked(false)}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  !ageStacked
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                나란히 비교
              </button>
            </div>
          </div>

          <AgeDistributionChart ageGroups={analytics.ageGroups} stacked={ageStacked} />
        </section>

        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">선호 직종 · 사업유형 현황</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                막대 또는 영역을 클릭하면 해당 직종·유형 신청자 목록으로 이동합니다.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setJobChartMode('jobs')}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  jobChartMode === 'jobs'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                선호 직종 TOP
              </button>
              <button
                type="button"
                onClick={() => setJobChartMode('programs')}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  jobChartMode === 'programs'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                사업유형 비중
              </button>
            </div>
          </div>

          <PreferredJobsChart
            desiredJobStats={analytics.desiredJobStats}
            programStats={analytics.programStats}
            mode={jobChartMode}
            onSelectJob={onFilterByJob}
            onSelectProgram={onFilterByProgram}
          />
        </section>
      </div>

      {/* Secondary Row: Regional District Chart + Quota Competition & Priority Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">지역별(행정동) 지원 현황</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                상위 12개 행정동별 지원자 수 분포입니다. 막대를 클릭하면 해당 지역 신청자를 조회합니다.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              총 {analytics.districtStats.length}개 지역
            </span>
          </div>

          <DistrictSupportChart
            districtStats={analytics.districtStats}
            onSelectDistrict={onFilterByDistrict}
          />
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-slate-900">사업유형별 정원 대비 경쟁률</h2>
              <button
                type="button"
                onClick={() => onNavigateTab('rubric')}
                className="text-xs font-semibold text-[#1E3A5F] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>정원 설정</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2 text-left">사업유형</th>
                    <th className="py-2 text-right">신청 / 정원</th>
                    <th className="py-2 text-right">경쟁률</th>
                    <th className="py-2 text-right">평균점수</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.programStats.map((stat) => (
                    <tr
                      key={stat.program}
                      onClick={() => onFilterByProgram(stat.program)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                        {stat.program}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {stat.count} / {stat.quota}명
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {stat.quota > 0 ? (
                          <span
                            className={
                              stat.competitionRate >= 1.5
                                ? 'font-semibold text-[#1E3A5F]'
                                : 'text-slate-700'
                            }
                          >
                            {stat.competitionRate.toFixed(2)}:1
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {stat.avgScore}점
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-200 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">기초연금 (공익 등)</span>
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  {analytics.priorityStats.basicPensionCount}명
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">독거노인</span>
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  {analytics.priorityStats.singleHouseholdCount}명
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">신규 신청자</span>
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  {analytics.priorityStats.newApplicantCount}명
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">자격·경력 보유</span>
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  {analytics.priorityStats.certificateCount}명
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              {analytics.issueCount > 0
                ? `확인 필요한 중복·오류 ${analytics.issueCount}건`
                : '모든 신청 데이터 점검 완료'}
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('cleanup')}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap shrink-0"
            >
              점검 내역 보기
            </button>
          </div>
        </section>
      </div>

      <ReportModal
        isOpen={isReportOpen}
        analytics={analytics}
        datasetName={datasetName}
        onClose={() => setIsReportOpen(false)}
      />
    </div>
  );
};
