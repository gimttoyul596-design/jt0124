import React from 'react';
import {
  BarChart3,
  CheckSquare,
  FileSpreadsheet,
  SlidersHorizontal,
  Table2,
  Upload,
  RotateCcw,
} from 'lucide-react';
import { AnalyticsSummary, WorkspaceTab } from '../types/applicant';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  analytics: AnalyticsSummary;
  datasetName: string;
  isSampleData: boolean;
  onOpenImport: () => void;
  onLoadSample: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  analytics,
  datasetName,
  isSampleData,
  onOpenImport,
  onLoadSample,
}) => {
  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ReactNode;
    meta?: string;
  }> = [
    {
      id: 'overview',
      label: '분석 요약',
      icon: <BarChart3 className="w-4 h-4 shrink-0" />,
      meta: `${analytics.activeCount}명`,
    },
    {
      id: 'cleanup',
      label: '데이터 정제 · 점검',
      icon: <CheckSquare className="w-4 h-4 shrink-0" />,
      meta: analytics.issueCount > 0 ? `${analytics.issueCount}건` : '완료',
    },
    {
      id: 'applicants',
      label: '신청자 통합 DB',
      icon: <Table2 className="w-4 h-4 shrink-0" />,
      meta: `${analytics.totalCount}행`,
    },
    {
      id: 'rubric',
      label: '선발기준 · 내보내기',
      icon: <SlidersHorizontal className="w-4 h-4 shrink-0" />,
    },
  ];

  return (
    <aside className="w-60 shrink-0 bg-white border-r border-slate-200 flex flex-col justify-between min-h-screen select-none">
      <div>
        <div className="px-5 h-16 flex items-center border-b border-slate-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded bg-[#1E3A5F] text-white flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <span className="text-[15px] font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
              노인일자리 DB 분석기
            </span>
          </div>
        </div>

        <div className="px-3 py-5">
          <div className="px-2.5 pb-2 text-xs font-medium text-slate-500">
            분석 작업 공간
          </div>
          <nav className="space-y-1" aria-label="주 메뉴">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#1E3A5F] text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.meta && (
                    <span
                      className={`text-xs font-mono tabular-nums shrink-0 ${
                        active ? 'text-slate-200' : 'text-slate-500'
                      }`}
                    >
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mx-3 border-t border-slate-200 pt-4 px-2.5 space-y-3">
          <div className="text-xs font-medium text-slate-500">현재 불러온 DB</div>
          <div className="space-y-1">
            <div className="text-sm font-semibold text-slate-900 truncate" title={datasetName}>
              {datasetName}
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              {isSampleData ? '샘플 데이터' : '업로드 파일'} · 총 {analytics.totalCount}건
            </div>
          </div>

          <div className="pt-1 space-y-2">
            <button
              type="button"
              onClick={onOpenImport}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>새 엑셀/CSV 불러오기</span>
            </button>
            {!isSampleData && (
              <button
                type="button"
                onClick={onLoadSample}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>샘플 DB로 돌아가기</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="px-5 py-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
        <div className="flex items-center justify-between tabular-nums">
          <span>선발 유력·확정</span>
          <span className="font-mono font-semibold text-slate-800">
            {analytics.statusCounts['선발 확정'] + analytics.statusCounts['선발 유력']}명
          </span>
        </div>
        <div className="flex items-center justify-between tabular-nums">
          <span>예비 대기</span>
          <span className="font-mono text-slate-700">{analytics.statusCounts['예비 대기']}명</span>
        </div>
        <div className="flex items-center justify-between tabular-nums">
          <span>보완 · 중복 · 부적격</span>
          <span className="font-mono text-amber-700">
            {analytics.statusCounts['보완 필요'] +
              analytics.statusCounts['중복 제외'] +
              analytics.statusCounts['부적격']}
            건
          </span>
        </div>
      </div>
    </aside>
  );
};
