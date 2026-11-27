import React from 'react';
import { Download, Upload } from 'lucide-react';
import { WorkspaceTab } from '../types/applicant';

interface TopBarProps {
  activeTab: WorkspaceTab;
  datasetName: string;
  onOpenImport: () => void;
  onExportExcel: () => void;
}

const TAB_TITLES: Record<WorkspaceTab, string> = {
  overview: '신청 현황 분석 요약',
  cleanup: '데이터 정제 · 중복 및 자격 점검',
  applicants: '신청자 통합 데이터베이스',
  rubric: '선발 배점 기준 · 정원 설정 및 내보내기',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  datasetName,
  onOpenImport,
  onExportExcel,
}) => {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0 text-sm">
        <span className="text-slate-500 whitespace-nowrap truncate max-w-[200px]">
          {datasetName}
        </span>
        <span className="text-slate-300" aria-hidden="true">
          /
        </span>
        <h1 className="font-semibold text-slate-900 whitespace-nowrap truncate">
          {TAB_TITLES[activeTab]}
        </h1>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenImport}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>DB 파일 불러오기</span>
        </button>
        <button
          type="button"
          onClick={onExportExcel}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>정리된 엑셀 다운로드</span>
        </button>
      </div>
    </header>
  );
};
