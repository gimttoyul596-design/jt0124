import React, { useRef, useState } from 'react';
import { Upload, X, FileSpreadsheet, AlertCircle, Check } from 'lucide-react';
import { ColumnMapping, MappingFieldKey } from '../types/applicant';
import {
  MAPPING_FIELD_LABELS,
  ParsedSheetResult,
  parseSpreadsheetFile,
} from '../utils/koreanParser';
import { downloadTemplateExcel } from '../utils/exporter';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmImport: (parsed: ParsedSheetResult, mapping: ColumnMapping) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  onConfirmImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedSheetResult | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);

  if (!isOpen) return null;

  const handleFile = async (file: File) => {
    setError(null);
    setIsLoading(true);
    try {
      const result = await parseSpreadsheetFile(file);
      if (result.rows.length === 0) {
        setError('파일에 분석할 신청자 행 데이터가 없습니다.');
        setIsLoading(false);
        return;
      }
      setParsed(result);
      setMapping(result.suggestedMapping);
    } catch (err) {
      setError(
        err instanceof Error
          ? `파일을 읽는 중 오류가 발생했습니다: ${err.message}`
          : '지원되지 않거나 손상된 파일입니다.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleMappingChange = (field: MappingFieldKey, headerName: string) => {
    if (!mapping) return;
    setMapping({ ...mapping, [field]: headerName });
  };

  const handleReset = () => {
    setParsed(null);
    setMapping(null);
    setError(null);
  };

  const missingRequired =
    mapping && (!mapping.name || !mapping.birthDate || !mapping.programType);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="신청자 DB 파일 불러오기"
    >
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {parsed ? '열 매핑 확인 및 데이터 불러오기' : '노인일자리 신청 DB 파일 불러오기'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {parsed
                ? `${parsed.fileName} (${parsed.rows.length}건 감지됨)`
                : '엑셀(.xlsx, .xls) 또는 CSV(.csv, UTF-8/EUC-KR) 파일을 올려주세요.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              handleReset();
              onClose();
            }}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-md flex items-start gap-2.5 text-sm text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {!parsed ? (
            <div className="space-y-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-[#1E3A5F] bg-slate-50'
                    : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                  }}
                />
                <div className="mx-auto w-11 h-11 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center mb-3">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  {isLoading
                    ? '파일을 읽고 열 구조를 분석하는 중입니다...'
                    : '클릭하거나 파일을 이곳으로 끌어다 놓으세요'}
                </div>
                <div className="text-xs text-slate-500 mt-1.5">
                  지원 형식: .xlsx · .xls · .csv (한글 EUC-KR 및 UTF-8 자동 인식)
                </div>
              </div>

              <div className="border border-slate-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/70">
                <div className="flex items-start gap-3">
                  <FileSpreadsheet className="w-5 h-5 text-[#1E3A5F] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      표준 입력 양식이 필요하신가요?
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      기관에서 자체 관리 중인 어떤 엑셀 파일도 열 매핑 기능으로 바로 불러올 수 있습니다.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={downloadTemplateExcel}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  표준 엑셀 양식 받기
                </button>
              </div>
            </div>
          ) : (
            mapping && (
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-slate-900">
                      1. 항목별 열 매핑 확인 (자동 감지됨)
                    </h3>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
                    >
                      다른 파일 선택
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {MAPPING_FIELD_LABELS.map((f) => (
                      <div
                        key={f.key}
                        className="border border-slate-200 rounded-md p-2.5 bg-white"
                      >
                        <label
                          htmlFor={`map-${f.key}`}
                          className="block text-xs font-semibold text-slate-800 mb-1"
                        >
                          {f.label}
                          {f.required && (
                            <span className="text-red-600 ml-1">*</span>
                          )}
                        </label>
                        <select
                          id={`map-${f.key}`}
                          value={mapping[f.key]}
                          onChange={(e) => handleMappingChange(f.key, e.target.value)}
                          className="w-full text-xs border border-slate-300 rounded px-2 py-1.5 bg-white text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                        >
                          <option value="">(연결 안 함)</option>
                          {parsed.headers.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                        <div className="text-[11px] text-slate-400 mt-1 truncate">
                          {f.hint}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-2">
                    2. 원본 데이터 미리보기 (상위 4행)
                  </h3>
                  <div className="border border-slate-200 rounded-md overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          {parsed.headers.slice(0, 8).map((h) => (
                            <th
                              key={h}
                              className="px-3 py-2 font-semibold whitespace-nowrap"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {parsed.rows.slice(0, 4).map((row, i) => (
                          <tr key={i} className="hover:bg-slate-50">
                            {parsed.headers.slice(0, 8).map((h) => (
                              <td
                                key={h}
                                className="px-3 py-2 text-slate-700 whitespace-nowrap max-w-[180px] truncate"
                              >
                                {String(row[h] ?? '') || '-'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            {missingRequired
              ? '필수 항목(성명, 생년월일/나이, 사업유형)의 열을 지정해주세요.'
              : parsed
              ? '불러오기 후 전화번호·생년월일·행정동 자동 정제 및 중복 점검이 실행됩니다.'
              : '모든 분석은 브라우저 내에서 안전하게 처리되며 외부로 전송되지 않습니다.'}
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                handleReset();
                onClose();
              }}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap"
            >
              취소
            </button>
            {parsed && mapping && (
              <button
                type="button"
                disabled={Boolean(missingRequired)}
                onClick={() => {
                  onConfirmImport(parsed, mapping);
                  handleReset();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{parsed.rows.length}건 분석 시작</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
