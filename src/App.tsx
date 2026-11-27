import { useMemo, useState } from 'react';
import { Menu, X } from 'lucide-react';
import {
  ApplicantRecord,
  ColumnMapping,
  ProgramQuotas,
  ProgramType,
  ScoringRubric,
  SelectionStatus,
  WorkspaceTab,
} from './types/applicant';
import {
  buildApplicantsFromRaw,
  computeAnalytics,
  DEFAULT_QUOTAS,
  DEFAULT_RUBRIC,
  extractDuplicateGroups,
  reevaluateApplicants,
} from './utils/analyzer';
import {
  normalizeBirthDateAndAge,
  normalizePhone,
  ParsedSheetResult,
} from './utils/koreanParser';
import { generateSampleRawRecords, SAMPLE_MAPPING } from './utils/sampleData';
import { exportOrganizedExcel } from './utils/exporter';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ImportModal } from './components/ImportModal';
import { OverviewView } from './components/OverviewView';
import { CleanupView } from './components/CleanupView';
import { ApplicantGridView } from './components/ApplicantGridView';
import { ApplicantDrawer } from './components/ApplicantDrawer';
import { RubricExportView } from './components/RubricExportView';

function createInitialSampleRecords(
  rubric: ScoringRubric,
  quotas: ProgramQuotas
): ApplicantRecord[] {
  const raw = generateSampleRawRecords();
  return buildApplicantsFromRaw(raw, SAMPLE_MAPPING, rubric, quotas);
}

export default function App() {
  const [quotas, setQuotas] = useState<ProgramQuotas>(DEFAULT_QUOTAS);
  const [rubric, setRubric] = useState<ScoringRubric>(DEFAULT_RUBRIC);
  const [records, setRecords] = useState<ApplicantRecord[]>(() =>
    createInitialSampleRecords(DEFAULT_RUBRIC, DEFAULT_QUOTAS)
  );
  const [datasetName, setDatasetName] = useState<string>('천안시시니어클럽_노인일자리_DB(정원1,492명).xlsx');
  const [isSampleData, setIsSampleData] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [selectedProgram, setSelectedProgram] = useState<ProgramType | '전체'>('전체');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('전체');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingApplicantId, setEditingApplicantId] = useState<string | null>(null);
  const [isImportOpen, setIsImportOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const analytics = useMemo(
    () => computeAnalytics(records, quotas),
    [records, quotas]
  );

  const editingApplicant = useMemo(
    () => records.find((r) => r.id === editingApplicantId) || null,
    [records, editingApplicantId]
  );

  const handleChangeQuotas = (nextQuotas: ProgramQuotas) => {
    setQuotas(nextQuotas);
    setRecords((prev) => reevaluateApplicants(prev, rubric, nextQuotas));
  };

  const handleChangeRubric = (nextRubric: ScoringRubric) => {
    setRubric(nextRubric);
    setRecords((prev) => reevaluateApplicants(prev, nextRubric, quotas));
  };

  const handleConfirmImport = (parsed: ParsedSheetResult, mapping: ColumnMapping) => {
    const built = buildApplicantsFromRaw(parsed.rows, mapping, rubric, quotas);
    setRecords(built);
    setDatasetName(parsed.fileName);
    setIsSampleData(false);
    setSelectedProgram('전체');
    setSelectedDistrict('전체');
    setSearchQuery('');
    setActiveTab('overview');
    showNotice(`${parsed.fileName} (${built.length}건) 분석 및 자동 정제를 완료했습니다.`);
  };

  const handleLoadSample = () => {
    setRecords(createInitialSampleRecords(rubric, quotas));
    setDatasetName('천안시시니어클럽_노인일자리_DB(정원1,492명).xlsx');
    setIsSampleData(true);
    setSelectedProgram('전체');
    setSelectedDistrict('전체');
    setSearchQuery('');
    setActiveTab('overview');
    showNotice('샘플 DB를 다시 불러왔습니다.');
  };

  const handleResolveDuplicateGroup = (groupId: string, keepRecordId: string) => {
    setRecords((prev) => {
      const updated = prev.map((r) => {
        if (r.duplicateGroupId !== groupId) return r;
        if (r.id === keepRecordId) {
          return { ...r, manualStatus: r.manualStatus === '중복 제외' ? null : r.manualStatus };
        }
        return { ...r, manualStatus: '중복 제외' as SelectionStatus };
      });
      return reevaluateApplicants(updated, rubric, quotas);
    });
    showNotice('선택한 접수 건만 유지하고 나머지 중복 건을 제외했습니다.');
  };

  const handleAutoResolveAllDuplicates = () => {
    const groups = extractDuplicateGroups(records);
    const excludeIds = new Set<string>();
    const keepIds = new Set<string>();

    groups.forEach((group) => {
      const active = group.records.filter((r) => r.finalStatus !== '중복 제외');
      if (active.length <= 1) return;
      // Keep the most recently applied (or highest rowIndex) record
      const sorted = [...active].sort((a, b) => {
        const dateCmp = (b.appliedAt || '').localeCompare(a.appliedAt || '');
        if (dateCmp !== 0) return dateCmp;
        return b.rowIndex - a.rowIndex;
      });
      keepIds.add(sorted[0].id);
      sorted.slice(1).forEach((r) => excludeIds.add(r.id));
    });

    setRecords((prev) => {
      const updated = prev.map((r) => {
        if (excludeIds.has(r.id)) {
          return { ...r, manualStatus: '중복 제외' as SelectionStatus };
        }
        if (keepIds.has(r.id) && r.manualStatus === '중복 제외') {
          return { ...r, manualStatus: null };
        }
        return r;
      });
      return reevaluateApplicants(updated, rubric, quotas);
    });
    showNotice(`중복 그룹 ${groups.length}건의 최신 접수 건을 기준으로 일괄 정리했습니다.`);
  };

  const handleUpdateStatus = (id: string, status: SelectionStatus | null) => {
    setRecords((prev) =>
      reevaluateApplicants(
        prev.map((r) => (r.id === id ? { ...r, manualStatus: status } : r)),
        rubric,
        quotas
      )
    );
  };

  const handleBulkUpdateStatus = (ids: string[], status: SelectionStatus | null) => {
    const idSet = new Set(ids);
    setRecords((prev) =>
      reevaluateApplicants(
        prev.map((r) => (idSet.has(r.id) ? { ...r, manualStatus: status } : r)),
        rubric,
        quotas
      )
    );
    showNotice(
      status
        ? `선택한 ${ids.length}건의 상태를 '${status}'(으)로 변경했습니다.`
        : `선택한 ${ids.length}건을 자동 판정 기준으로 복원했습니다.`
    );
  };

  const handleSaveApplicant = (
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
  ) => {
    const phoneNorm = normalizePhone(updates.phone);
    const birthNorm = normalizeBirthDateAndAge(updates.birthDate);

    setRecords((prev) =>
      reevaluateApplicants(
        prev.map((r) => {
          if (r.id !== id) return r;
          return {
            ...r,
            phone: phoneNorm.formatted || updates.phone.trim(),
            birthDate: birthNorm.birthDate || updates.birthDate.trim(),
            age: birthNorm.age,
            programType: updates.programType,
            desiredJob: updates.desiredJob,
            basicPension: updates.basicPension,
            singleHousehold: updates.singleHousehold,
            lowIncome: updates.lowIncome,
            newApplicant: updates.newApplicant,
            interviewScore: updates.interviewScore,
            concurrentWork: updates.concurrentWork,
            notes: updates.notes,
            manualStatus: updates.manualStatus,
          };
        }),
        rubric,
        quotas
      )
    );
    showNotice('신청자 정보와 배점·판정 결과를 업데이트했습니다.');
  };

  const handleExportExcel = () => {
    exportOrganizedExcel(records, analytics);
    showNotice('정리된 4개 시트 통합 엑셀(.xlsx) 파일을 생성했습니다.');
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          analytics={analytics}
          datasetName={datasetName}
          isSampleData={isSampleData}
          onOpenImport={() => setIsImportOpen(true)}
          onLoadSample={handleLoadSample}
        />
      </div>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-slate-900/40 flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="relative bg-white h-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-3 p-1.5 text-slate-500 hover:text-slate-900"
              aria-label="메뉴 닫기"
            >
              <X className="w-4 h-4" />
            </button>
            <Sidebar
              activeTab={activeTab}
              onSelectTab={(tab) => {
                setActiveTab(tab);
                setMobileMenuOpen(false);
              }}
              analytics={analytics}
              datasetName={datasetName}
              isSampleData={isSampleData}
              onOpenImport={() => {
                setMobileMenuOpen(false);
                setIsImportOpen(true);
              }}
              onLoadSample={() => {
                setMobileMenuOpen(false);
                handleLoadSample();
              }}
            />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-center lg:hidden bg-white border-b border-slate-200 px-4 h-12 justify-between">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800"
          >
            <Menu className="w-4 h-4" />
            <span>노인일자리 DB 분석기</span>
          </button>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            총 {analytics.totalCount}건
          </span>
        </div>

        <TopBar
          activeTab={activeTab}
          datasetName={datasetName}
          onOpenImport={() => setIsImportOpen(true)}
          onExportExcel={handleExportExcel}
        />

        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          {notice && (
            <div
              role="status"
              className="mb-5 px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-md flex items-center justify-between"
            >
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-slate-300 hover:text-white ml-4"
              >
                닫기
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              analytics={analytics}
              datasetName={datasetName}
              onNavigateTab={setActiveTab}
              onFilterByProgram={(prog) => {
                setSelectedProgram(prog);
                setSelectedDistrict('전체');
                setSearchQuery('');
                setActiveTab('applicants');
              }}
              onFilterByDistrict={(dist) => {
                setSelectedDistrict(dist);
                setSelectedProgram('전체');
                setSearchQuery('');
                setActiveTab('applicants');
              }}
              onFilterByJob={(job) => {
                setSelectedProgram('전체');
                setSelectedDistrict('전체');
                setSearchQuery(job);
                setActiveTab('applicants');
              }}
            />
          )}

          {activeTab === 'cleanup' && (
            <CleanupView
              records={records}
              onResolveDuplicateGroup={handleResolveDuplicateGroup}
              onAutoResolveAllDuplicates={handleAutoResolveAllDuplicates}
              onUpdateStatus={handleUpdateStatus}
              onSelectApplicant={setEditingApplicantId}
            />
          )}

          {activeTab === 'applicants' && (
            <ApplicantGridView
              records={records}
              quotas={quotas}
              interviewMaxScore={rubric.interviewMaxScore}
              selectedProgram={selectedProgram}
              onChangeProgram={setSelectedProgram}
              selectedDistrict={selectedDistrict}
              onChangeDistrict={setSelectedDistrict}
              searchQuery={searchQuery}
              onChangeSearchQuery={setSearchQuery}
              onSelectApplicant={setEditingApplicantId}
              onBulkUpdateStatus={handleBulkUpdateStatus}
            />
          )}

          {activeTab === 'rubric' && (
            <RubricExportView
              quotas={quotas}
              rubric={rubric}
              onChangeQuotas={handleChangeQuotas}
              onChangeRubric={handleChangeRubric}
              records={records}
              analytics={analytics}
            />
          )}
        </main>
      </div>

      <ImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onConfirmImport={handleConfirmImport}
      />

      <ApplicantDrawer
        applicant={editingApplicant}
        interviewMaxScore={rubric.interviewMaxScore}
        onClose={() => setEditingApplicantId(null)}
        onSaveApplicant={handleSaveApplicant}
      />
    </div>
  );
}
