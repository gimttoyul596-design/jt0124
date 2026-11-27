import React, { useEffect, useState } from 'react';
import { FileDown, Image as ImageIcon, RotateCcw, X } from 'lucide-react';
import { AnalyticsSummary } from '../types/applicant';
import {
  downloadReportAsPdf,
  downloadReportAsPng,
  generateExecutiveSummaryText,
  renderReportCanvas,
  ReportOptions,
} from '../utils/reportGenerator';

interface ReportModalProps {
  isOpen: boolean;
  analytics: AnalyticsSummary;
  datasetName?: string;
  onClose: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  analytics,
  datasetName,
  onClose,
}) => {
  const [title, setTitle] = useState('천안시 노인일자리 신청 DB 분석 보고서');
  const [summaryText, setSummaryText] = useState('');
  const [includeTable, setIncludeTable] = useState(true);
  const [includeCharts, setIncludeCharts] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [exportingType, setExportingType] = useState<'pdf' | 'png' | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSummaryText(generateExecutiveSummaryText(analytics, datasetName));
  }, [isOpen, analytics, datasetName]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsRendering(true);

    const timer = window.setTimeout(async () => {
      try {
        const opts: ReportOptions = {
          title,
          summaryText,
          datasetName,
          includeTable,
          includeCharts,
        };
        const canvas = await renderReportCanvas(analytics, opts);
        if (!cancelled) {
          setPreviewUrl(canvas.toDataURL('image/png'));
        }
      } finally {
        if (!cancelled) {
          setIsRendering(false);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, analytics, datasetName, title, summaryText, includeTable, includeCharts]);

  if (!isOpen) return null;

  const currentOptions: ReportOptions = {
    title,
    summaryText,
    datasetName,
    includeTable,
    includeCharts,
  };

  const handleDownloadPdf = async () => {
    setExportingType('pdf');
    try {
      await downloadReportAsPdf(analytics, currentOptions);
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadPng = async () => {
    setExportingType('png');
    try {
      await downloadReportAsPng(analytics, currentOptions);
    } finally {
      setExportingType(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="통계 보고서 생성"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">통계 요약 보고서 생성</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              현재 통계 데이터와 요약 텍스트를 확인·수정한 뒤 PDF 또는 PNG 이미지로 저장할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
            aria-label="보고서 모달 닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Left Editor / Right Live A4 Preview */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          <div className="lg:col-span-5 p-6 border-b lg:border-b-0 lg:border-r border-slate-200 overflow-y-auto space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                보고서 제목
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-md px-3 py-2 text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  요약 텍스트 (편집 가능)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setSummaryText(generateExecutiveSummaryText(analytics, datasetName))
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>통계 기반 자동 요약 복원</span>
                </button>
              </div>
              <textarea
                rows={10}
                value={summaryText}
                onChange={(e) => setSummaryText(e.target.value)}
                className="w-full text-xs leading-relaxed border border-slate-300 rounded-md px-3 py-2.5 text-slate-800 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="text-xs font-semibold text-slate-700">보고서 포함 항목</div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeTable}
                  onChange={(e) => setIncludeTable(e.target.checked)}
                  className="rounded border-slate-300 accent-[#1E3A5F]"
                />
                <span>사업유형별 정원·경쟁률·판정 요약표</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeCharts}
                  onChange={(e) => setIncludeCharts(e.target.checked)}
                  className="rounded border-slate-300 accent-[#1E3A5F]"
                />
                <span>연령대 분포 · 선호 직종 · 행정동별 차트</span>
              </label>
            </div>
          </div>

          {/* Right Live Preview */}
          <div className="lg:col-span-7 bg-slate-100 p-6 overflow-y-auto flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3 text-xs text-slate-600">
              <span className="font-semibold">A4 보고서 미리보기</span>
              <span className="font-mono text-[11px] text-slate-500">
                {isRendering ? '미리보기 생성 중...' : '실제 저장 결과와 동일'}
              </span>
            </div>

            {previewUrl ? (
              <div className="w-full max-w-[540px] bg-white border border-slate-300 rounded-sm overflow-hidden">
                <img
                  src={previewUrl}
                  alt="생성된 노인일자리 통계 분석 보고서 미리보기"
                  className="w-full h-auto block"
                />
              </div>
            ) : (
              <div className="w-full max-w-[540px] aspect-[1240/1754] bg-white border border-slate-200 rounded-sm flex items-center justify-center text-xs text-slate-500">
                보고서 이미지를 렌더링하고 있습니다...
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 tabular-nums">
            유효 신청 {analytics.activeCount.toLocaleString()}명 · 평균 만 {analytics.averageAge}세 기준
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap"
            >
              닫기
            </button>
            <button
              type="button"
              disabled={exportingType !== null}
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{exportingType === 'png' ? '저장 중...' : '이미지(.png) 저장'}</span>
            </button>
            <button
              type="button"
              disabled={exportingType !== null}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50 whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{exportingType === 'pdf' ? '생성 중...' : 'PDF(.pdf) 저장'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
