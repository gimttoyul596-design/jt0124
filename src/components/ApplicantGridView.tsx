import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutList,
  Search,
  Table2,
  X,
} from 'lucide-react';
import {
  ApplicantRecord,
  ProgramQuotas,
  ProgramType,
  SelectionStatus,
} from '../types/applicant';
import {
  isBasicPensionRequired,
  isInterviewProgram,
  PROGRAM_TYPES,
} from '../utils/analyzer';

interface ApplicantGridViewProps {
  records: ApplicantRecord[];
  quotas: ProgramQuotas;
  interviewMaxScore: number;
  selectedProgram: ProgramType | '전체';
  onChangeProgram: (program: ProgramType | '전체') => void;
  selectedDistrict: string;
  onChangeDistrict: (district: string) => void;
  searchQuery: string;
  onChangeSearchQuery: (query: string) => void;
  onSelectApplicant: (id: string) => void;
  onBulkUpdateStatus: (ids: string[], status: SelectionStatus | null) => void;
}

type ViewMode = 'grouped' | 'table';
type SortKey = 'rowIndex' | 'totalScore' | 'interviewScore' | 'age' | 'name' | 'appliedAt';
type SortMode = 'programScore' | 'jobScore' | 'totalScore' | 'manual';

const STATUS_OPTIONS: Array<SelectionStatus | '전체'> = [
  '전체',
  '선발 확정',
  '선발 유력',
  '예비 대기',
  '보완 필요',
  '중복 제외',
  '부적격',
];

const DEFAULT_PREVIEW_ROWS = 5;

function getShortProgramLabel(program: ProgramType): string {
  switch (program) {
    case '공익활동형':
      return '공익활동';
    case '노인역량활용':
      return '역량활용';
    case '공동체사업단':
      return '공동체';
    case '취업알선형':
      return '취업알선';
    case '미분류':
      return '미분류';
  }
}

function getUnitKey(rec: ApplicantRecord): string {
  const jobName = (rec.desiredJob || '').trim() || '세부 미기재';
  return `${rec.programType}::${jobName}`;
}

export const ApplicantGridView: React.FC<ApplicantGridViewProps> = ({
  records,
  quotas,
  interviewMaxScore,
  selectedProgram,
  onChangeProgram,
  selectedDistrict,
  onChangeDistrict,
  searchQuery,
  onChangeSearchQuery,
  onSelectApplicant,
  onBulkUpdateStatus,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('grouped');
  const [statusFilter, setStatusFilter] = useState<SelectionStatus | '전체'>('전체');
  const [selectedUnitKey, setSelectedUnitKey] = useState<string>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('jobScore');
  const [sortKey, setSortKey] = useState<SortKey>('totalScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [expandedJobs, setExpandedJobs] = useState<Set<string>>(new Set());
  const [collapsedJobs, setCollapsedJobs] = useState<Set<string>>(new Set());
  const [page, setPage] = useState<number>(1);
  const PAGE_SIZE = 100;

  const districts = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.district) set.add(r.district);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ko'));
  }, [records]);

  // All business-unit tabs grouped by ProgramType in canonical order
  const unitTabGroups = useMemo(() => {
    const progMap = new Map<
      ProgramType,
      Array<{ key: string; program: ProgramType; jobName: string; tabLabel: string; count: number }>
    >();

    records.forEach((r) => {
      if (selectedProgram !== '전체' && r.programType !== selectedProgram) return;
      if (!progMap.has(r.programType)) progMap.set(r.programType, []);
      const jobName = (r.desiredJob || '').trim() || '세부 미기재';
      const key = `${r.programType}::${jobName}`;
      const arr = progMap.get(r.programType)!;
      const existing = arr.find((u) => u.key === key);
      if (existing) {
        existing.count += 1;
      } else {
        arr.push({
          key,
          program: r.programType,
          jobName,
          tabLabel: `${getShortProgramLabel(r.programType)}-${jobName}`,
          count: 1,
        });
      }
    });

    return PROGRAM_TYPES.filter((p) => progMap.has(p)).map((p) => ({
      program: p,
      shortLabel: getShortProgramLabel(p),
      tabs: progMap.get(p)!.sort((a, b) => a.jobName.localeCompare(b.jobName, 'ko')),
    }));
  }, [records, selectedProgram]);

  useEffect(() => {
    if (selectedUnitKey === 'ALL') return;
    const stillExists = unitTabGroups.some((g) =>
      g.tabs.some((t) => t.key === selectedUnitKey)
    );
    if (!stillExists) {
      setSelectedUnitKey('ALL');
    }
  }, [unitTabGroups, selectedUnitKey]);

  const activeUnitInfo = useMemo(() => {
    if (selectedUnitKey === 'ALL') return null;
    for (const g of unitTabGroups) {
      const found = g.tabs.find((t) => t.key === selectedUnitKey);
      if (found) return found;
    }
    return null;
  }, [unitTabGroups, selectedUnitKey]);

  const compareByScoreDesc = (a: ApplicantRecord, b: ApplicantRecord) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.scoreBreakdown.interviewScore !== a.scoreBreakdown.interviewScore) {
      return b.scoreBreakdown.interviewScore - a.scoreBreakdown.interviewScore;
    }
    if ((b.age ?? -1) !== (a.age ?? -1)) return (b.age ?? -1) - (a.age ?? -1);
    return a.rowIndex - b.rowIndex;
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records
      .filter((r) => {
        if (selectedProgram !== '전체' && r.programType !== selectedProgram) return false;
        if (selectedUnitKey !== 'ALL' && getUnitKey(r) !== selectedUnitKey) return false;
        if (selectedDistrict !== '전체' && r.district !== selectedDistrict) return false;
        if (statusFilter !== '전체' && r.finalStatus !== statusFilter) return false;
        if (q) {
          const hay = `${r.name} ${r.phone} ${r.address} ${r.desiredJob} ${r.district} ${r.certificate}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (selectedUnitKey !== 'ALL') {
          if (sortMode === 'manual') {
            // allow manual column header sorting inside unit tab too
          } else {
            return compareByScoreDesc(a, b);
          }
        }

        if (viewMode === 'grouped' || sortMode === 'jobScore') {
          const progCmp =
            PROGRAM_TYPES.indexOf(a.programType) - PROGRAM_TYPES.indexOf(b.programType);
          if (progCmp !== 0) return progCmp;
          const jobA = (a.desiredJob || '').trim() || '세부 미기재';
          const jobB = (b.desiredJob || '').trim() || '세부 미기재';
          const jobCmp = jobA.localeCompare(jobB, 'ko');
          if (jobCmp !== 0) return jobCmp;
          return compareByScoreDesc(a, b);
        }

        if (sortMode === 'programScore') {
          const progCmp =
            PROGRAM_TYPES.indexOf(a.programType) - PROGRAM_TYPES.indexOf(b.programType);
          if (progCmp !== 0) return progCmp;
          return compareByScoreDesc(a, b);
        }

        if (sortMode === 'totalScore') {
          return compareByScoreDesc(a, b);
        }

        let cmp = 0;
        if (sortKey === 'totalScore') {
          cmp = a.totalScore - b.totalScore;
          if (cmp === 0) cmp = a.scoreBreakdown.interviewScore - b.scoreBreakdown.interviewScore;
          if (cmp === 0) cmp = (a.age ?? -1) - (b.age ?? -1);
          if (cmp === 0) cmp = b.rowIndex - a.rowIndex;
        } else if (sortKey === 'interviewScore') {
          cmp = a.scoreBreakdown.interviewScore - b.scoreBreakdown.interviewScore;
          if (cmp === 0) cmp = a.totalScore - b.totalScore;
        } else if (sortKey === 'age') {
          cmp = (a.age ?? -1) - (b.age ?? -1);
        } else if (sortKey === 'name') {
          cmp = a.name.localeCompare(b.name);
        } else if (sortKey === 'appliedAt') {
          cmp = (a.appliedAt || '').localeCompare(b.appliedAt || '');
        } else {
          cmp = a.rowIndex - b.rowIndex;
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [
    records,
    selectedProgram,
    selectedUnitKey,
    selectedDistrict,
    statusFilter,
    searchQuery,
    viewMode,
    sortMode,
    sortKey,
    sortDir,
  ]);

  // Grouped structure: ProgramType -> Business Unit (desiredJob) -> Score-sorted ApplicantRecord[]
  const groupedSections = useMemo(() => {
    const programMap = new Map<
      ProgramType,
      {
        program: ProgramType;
        totalCount: number;
        selectedCount: number;
        avgScore: number;
        units: Array<{
          key: string;
          jobName: string;
          tabLabel: string;
          records: ApplicantRecord[];
          selectedCount: number;
          avgScore: number;
          maxScore: number;
        }>;
      }
    >();

    PROGRAM_TYPES.forEach((p) => {
      const bucket = filtered.filter((r) => r.programType === p);
      if (bucket.length === 0) return;

      const unitMap = new Map<string, ApplicantRecord[]>();
      bucket.forEach((r) => {
        const jobName = (r.desiredJob || '').trim() || '세부 미기재';
        if (!unitMap.has(jobName)) unitMap.set(jobName, []);
        unitMap.get(jobName)!.push(r);
      });

      const units = Array.from(unitMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0], 'ko'))
        .map(([jobName, unitRecords]) => {
          const sorted = [...unitRecords].sort(compareByScoreDesc);
          const avg =
            sorted.length > 0
              ? Math.round((sorted.reduce((s, r) => s + r.totalScore, 0) / sorted.length) * 10) / 10
              : 0;
          const max = sorted.length > 0 ? sorted[0].totalScore : 0;
          const selectedCnt = sorted.filter(
            (r) => r.finalStatus === '선발 확정' || r.finalStatus === '선발 유력'
          ).length;
          return {
            key: `${p}::${jobName}`,
            jobName,
            tabLabel: `${getShortProgramLabel(p)}-${jobName}`,
            records: sorted,
            selectedCount: selectedCnt,
            avgScore: avg,
            maxScore: max,
          };
        });

      const avgProg =
        Math.round((bucket.reduce((s, r) => s + r.totalScore, 0) / bucket.length) * 10) / 10;
      const selectedProg = bucket.filter(
        (r) => r.finalStatus === '선발 확정' || r.finalStatus === '선발 유력'
      ).length;

      programMap.set(p, {
        program: p,
        totalCount: bucket.length,
        selectedCount: selectedProg,
        avgScore: avgProg,
        units,
      });
    });

    return PROGRAM_TYPES.map((p) => programMap.get(p)).filter(
      (s): s is NonNullable<typeof s> => Boolean(s)
    );
  }, [filtered]);

  const programTabCounts = useMemo(() => {
    const map: Record<ProgramType, number> = {
      공익활동형: 0,
      노인역량활용: 0,
      공동체사업단: 0,
      취업알선형: 0,
      미분류: 0,
    };
    records.forEach((r) => {
      map[r.programType] += 1;
    });
    return map;
  }, [records]);

  const groupCounts = useMemo(() => {
    const map = new Map<string, number>();
    if (sortMode !== 'programScore' && sortMode !== 'jobScore') return map;
    filtered.forEach((r) => {
      const key = sortMode === 'programScore' ? r.programType : getUnitKey(r);
      map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [filtered, sortMode]);

  useEffect(() => {
    setPage(1);
  }, [
    records.length,
    selectedProgram,
    selectedUnitKey,
    selectedDistrict,
    statusFilter,
    searchQuery,
    viewMode,
    sortMode,
    sortKey,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRecords = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const toggleSort = (key: SortKey) => {
    setSortMode('manual');
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' || key === 'rowIndex' ? 'asc' : 'desc');
    }
  };

  const allFilteredSelected =
    pagedRecords.length > 0 && pagedRecords.every((r) => checkedIds.has(r.id));

  const toggleAllPaged = () => {
    if (allFilteredSelected) {
      const next = new Set(checkedIds);
      pagedRecords.forEach((r) => next.delete(r.id));
      setCheckedIds(next);
    } else {
      const next = new Set(checkedIds);
      pagedRecords.forEach((r) => next.add(r.id));
      setCheckedIds(next);
    }
  };

  const toggleUnitSelection = (unitRecords: ApplicantRecord[]) => {
    const allChecked = unitRecords.every((r) => checkedIds.has(r.id));
    const next = new Set(checkedIds);
    if (allChecked) {
      unitRecords.forEach((r) => next.delete(r.id));
    } else {
      unitRecords.forEach((r) => next.add(r.id));
    }
    setCheckedIds(next);
  };

  const toggleRow = (id: string) => {
    const next = new Set(checkedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCheckedIds(next);
  };

  const toggleCollapseUnit = (key: string) => {
    setCollapsedJobs((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleExpandRows = (key: string) => {
    setExpandedJobs((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAllUnits = () => {
    setCollapsedJobs(new Set());
    const allKeys = new Set<string>();
    groupedSections.forEach((sec) => sec.units.forEach((u) => allKeys.add(u.key)));
    setExpandedJobs(allKeys);
  };

  const collapseAllToPreview = () => {
    setCollapsedJobs(new Set());
    setExpandedJobs(new Set());
  };

  const handleSelectUnitTab = (unitKey: string) => {
    setSelectedUnitKey(unitKey);
    if (unitKey !== 'ALL') {
      setSortMode('jobScore');
    }
  };

  const getStatusTextClass = (status: SelectionStatus): string => {
    switch (status) {
      case '선발 확정':
        return 'text-emerald-700 font-semibold';
      case '선발 유력':
        return 'text-[#1E3A5F] font-semibold';
      case '예비 대기':
        return 'text-slate-700';
      case '보완 필요':
        return 'text-amber-700 font-semibold';
      case '중복 제외':
        return 'text-slate-400 line-through';
      case '부적격':
        return 'text-red-700 font-semibold';
    }
  };

  const renderInterviewBar = (rec: ApplicantRecord) => {
    if (!isInterviewProgram(rec.programType)) {
      return <span className="text-slate-300 font-mono">-</span>;
    }
    if (rec.interviewScore === null) {
      return (
        <div className="inline-flex items-center gap-2">
          <div className="w-16 h-2 bg-amber-50 border border-dashed border-amber-300 rounded-sm shrink-0" />
          <span className="text-amber-700 w-10 text-right">미입력</span>
        </div>
      );
    }
    const max = Math.max(1, interviewMaxScore);
    const score = rec.scoreBreakdown.interviewScore;
    const pct = Math.min(100, Math.round((score / max) * 100));
    const barColor =
      pct >= 80 ? 'bg-[#1E3A5F]' : pct >= 55 ? 'bg-blue-600' : 'bg-slate-400';

    return (
      <div className="inline-flex items-center gap-2">
        <div
          className="w-16 h-2 bg-slate-100 rounded-sm overflow-hidden shrink-0"
          title={`면접 ${score}점 / ${interviewMaxScore}점 (${pct}%)`}
        >
          <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
        </div>
        <span className="font-mono tabular-nums text-slate-800 w-10 text-right">
          {score}점
        </span>
      </div>
    );
  };

  const getPriorityLabels = (rec: ApplicantRecord) =>
    [
      isBasicPensionRequired(rec.programType) && rec.basicPension ? '기초연금' : null,
      rec.singleHousehold ? '독거' : null,
      rec.lowIncome ? '저소득' : null,
      rec.newApplicant ? '신규' : null,
    ]
      .filter(Boolean)
      .join(' · ');

  const isSingleUnitTabSelected = selectedUnitKey !== 'ALL';

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        {/* Row 1: Program Category Tabs & View Mode Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => {
                onChangeProgram('전체');
                setSelectedUnitKey('ALL');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                selectedProgram === '전체'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              전체 ({records.length.toLocaleString()})
            </button>
            {PROGRAM_TYPES.filter(
              (p) => p !== '미분류' || records.some((r) => r.programType === '미분류')
            ).map((prog) => (
              <button
                key={prog}
                type="button"
                onClick={() => {
                  onChangeProgram(prog);
                  setSelectedUnitKey('ALL');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  selectedProgram === prog
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {prog} ({programTabCounts[prog].toLocaleString()})
              </button>
            ))}
          </div>

          {!isSingleUnitTabSelected && (
            <div
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md"
              role="group"
              aria-label="보기 방식 선택"
            >
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  viewMode === 'grouped'
                    ? 'bg-white text-[#1E3A5F] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>사업단별 정리 (점수순)</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  viewMode === 'table'
                    ? 'bg-white text-[#1E3A5F] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>전체 통합 표</span>
              </button>
            </div>
          )}
        </div>

        {/* Row 2: 사업단별 바로가기 탭 (예: 공익활동-에코천안, 역량활용-가스안전관리원, 공동체-너두나두 호두과자) */}
        <div className="pt-2.5 border-t border-slate-100 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              사업단별 탭 바로보기
            </span>
            <button
              type="button"
              onClick={() => handleSelectUnitTab('ALL')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                selectedUnitKey === 'ALL'
                  ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              전체 사업단 한눈에 보기
            </button>
          </div>

          <div className="space-y-1.5">
            {unitTabGroups.map((group) => (
              <div key={group.program} className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500 w-16 shrink-0">
                  {group.shortLabel}
                </span>
                <div className="flex flex-wrap items-center gap-1.5 flex-1">
                  {group.tabs.map((tab) => {
                    const active = selectedUnitKey === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => handleSelectUnitTab(tab.key)}
                        className={`px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap tabular-nums ${
                          active
                            ? 'bg-[#1E3A5F] text-white border-[#1E3A5F] font-semibold'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900 font-medium'
                        }`}
                      >
                        {tab.tabLabel} ({tab.count})
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Row 3: Search, District, Status & Sort Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onChangeSearchQuery(e.target.value)}
                placeholder="성명, 연락처, 주소, 사업명 검색"
                className="pl-8 pr-7 py-1.5 text-xs border border-slate-300 rounded-md w-56 focus:outline-none focus:border-[#1E3A5F]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onChangeSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="검색어 지우기"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={selectedDistrict}
              onChange={(e) => onChangeDistrict(e.target.value)}
              aria-label="행정동 필터"
              className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-800 focus:outline-none focus:border-[#1E3A5F]"
            >
              <option value="전체">전체 지역</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as SelectionStatus | '전체')}
              aria-label="판정 상태 필터"
              className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 bg-white text-slate-800 focus:outline-none focus:border-[#1E3A5F]"
            >
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st === '전체' ? '전체 상태' : st}
                </option>
              ))}
            </select>
          </div>

          {!isSingleUnitTabSelected && viewMode === 'grouped' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={expandAllUnits}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                모든 사업단 전체 펼치기
              </button>
              <button
                type="button"
                onClick={collapseAllToPreview}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                상위 {DEFAULT_PREVIEW_ROWS}명씩 요약 보기
              </button>
            </div>
          ) : !isSingleUnitTabSelected ? (
            <div
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md"
              role="group"
              aria-label="점수 정렬 기준"
            >
              <button
                type="button"
                onClick={() => setSortMode('jobScore')}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  sortMode === 'jobScore'
                    ? 'bg-white text-[#1E3A5F] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                사업단별 점수순
              </button>
              <button
                type="button"
                onClick={() => setSortMode('programScore')}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  sortMode === 'programScore'
                    ? 'bg-white text-[#1E3A5F] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                유형별 점수순
              </button>
              <button
                type="button"
                onClick={() => setSortMode('totalScore')}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                  sortMode === 'totalScore'
                    ? 'bg-white text-[#1E3A5F] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                전체 점수순
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSortMode('jobScore')}
              className="px-3 py-1.5 text-xs font-semibold text-[#1E3A5F] bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap"
            >
              점수 높은순 재정렬
            </button>
          )}
        </div>

        {/* Status Summary & Bulk Actions Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="text-slate-600 tabular-nums">
            {activeUnitInfo ? (
              <>
                <span className="font-bold text-[#1E3A5F] mr-1.5">
                  [{activeUnitInfo.tabLabel}]
                </span>
                조회 결과{' '}
                <span className="font-semibold text-slate-900">
                  {filtered.length.toLocaleString()}명
                </span>
                <span className="ml-2 text-slate-500">· 점수 높은순 자동 정렬 중</span>
              </>
            ) : (
              <>
                조회 결과{' '}
                <span className="font-semibold text-slate-900">
                  {filtered.length.toLocaleString()}건
                </span>
                {viewMode === 'grouped' ? (
                  <span className="ml-2 text-slate-500">
                    · {groupedSections.length}개 사업유형 ·{' '}
                    {groupedSections.reduce((s, g) => s + g.units.length, 0)}개 사업단별 점수
                    높은순 정렬
                  </span>
                ) : sortMode === 'jobScore' ? (
                  <span className="ml-2 text-slate-500">· 세부 사업단별 점수 높은순</span>
                ) : sortMode === 'programScore' ? (
                  <span className="ml-2 text-slate-500">
                    · 공익활동형 → 노인역량활용 → 공동체사업단 유형별 점수 높은순
                  </span>
                ) : sortMode === 'totalScore' ? (
                  <span className="ml-2 text-slate-500">· 전체 합계 점수 높은순</span>
                ) : null}
              </>
            )}
            {checkedIds.size > 0 && (
              <span className="ml-2 text-[#1E3A5F] font-semibold">
                · {checkedIds.size}건 선택됨
              </span>
            )}
          </div>

          {checkedIds.size > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStatus(Array.from(checkedIds), '선발 확정');
                  setCheckedIds(new Set());
                }}
                className="px-2.5 py-1 font-semibold text-white bg-[#1E3A5F] rounded hover:bg-[#162C49] whitespace-nowrap"
              >
                선발 확정
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStatus(Array.from(checkedIds), '예비 대기');
                  setCheckedIds(new Set());
                }}
                className="px-2.5 py-1 font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
              >
                예비 대기
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStatus(Array.from(checkedIds), '중복 제외');
                  setCheckedIds(new Set());
                }}
                className="px-2.5 py-1 font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
              >
                중복 제외
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStatus(Array.from(checkedIds), null);
                  setCheckedIds(new Set());
                }}
                className="px-2.5 py-1 font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
              >
                자동 판정 복원
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg px-4 py-12 text-center text-sm text-slate-500">
          조건에 일치하는 신청자가 없습니다. 필터를 초기화하거나 검색어를 변경해 보세요.
        </div>
      ) : isSingleUnitTabSelected ? (
        /* Single Dedicated Business-Unit Tab View (e.g. 공익활동-에코천안) */
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {activeUnitInfo && (
            <div className="px-5 py-3.5 bg-[#1E3A5F] text-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-sm font-bold">{activeUnitInfo.tabLabel}</h2>
                <span className="text-xs text-slate-200 tabular-nums">
                  {activeUnitInfo.program} · 신청자 {filtered.length.toLocaleString()}명
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-slate-200">
                <span>
                  선발유력·확정{' '}
                  {filtered
                    .filter(
                      (r) => r.finalStatus === '선발 확정' || r.finalStatus === '선발 유력'
                    )
                    .length.toLocaleString()}
                  명
                </span>
                <span>
                  최고 {Math.max(...filtered.map((r) => r.totalScore))}점
                </span>
                <span>
                  평균{' '}
                  {(
                    Math.round(
                      (filtered.reduce((s, r) => s + r.totalScore, 0) / filtered.length) * 10
                    ) / 10
                  ).toFixed(1)}
                  점
                </span>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-3 w-9">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleAllPaged}
                      aria-label="현재 목록 전체 선택"
                      className="rounded border-slate-300 accent-[#1E3A5F]"
                    />
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">사업단 순위</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('rowIndex')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>연번</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>성명</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('age')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>만나이·성별</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">연락처</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">행정동</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">우대요건</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('interviewScore')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>면접 점수</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('totalScore')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>총점(유형순위)</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">판정 상태</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">점검사항</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedRecords.map((rec, idx) => {
                  const priorityLabels = getPriorityLabels(rec);
                  const unitRank = (safePage - 1) * PAGE_SIZE + idx + 1;
                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onSelectApplicant(rec.id)}
                      className="h-10 hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td
                        className="px-3 py-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={checkedIds.has(rec.id)}
                          onChange={() => toggleRow(rec.id)}
                          aria-label={`${rec.name} 선택`}
                          className="rounded border-slate-300 accent-[#1E3A5F]"
                        />
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums font-semibold text-[#1E3A5F] whitespace-nowrap">
                        {unitRank}위
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-500">
                        {rec.rowIndex}
                      </td>
                      <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                        {rec.name}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {rec.age !== null ? `만 ${rec.age}세` : '-'} · {rec.gender}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {rec.phone || <span className="text-amber-700">미기재</span>}
                      </td>
                      <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                        {rec.district}
                      </td>
                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap max-w-[180px] truncate">
                        {priorityLabels || '-'}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {renderInterviewBar(rec)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-slate-900">{rec.totalScore}점</span>
                        {rec.programRank !== null && (
                          <span className="text-slate-400"> ({rec.programRank}위)</span>
                        )}
                      </td>
                      <td
                        className={`px-3 py-2 whitespace-nowrap ${getStatusTextClass(
                          rec.finalStatus
                        )}`}
                      >
                        {rec.finalStatus}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap max-w-[180px] truncate">
                        {rec.issues.length > 0 ? (
                          <span className="text-amber-700">
                            {rec.issues.length}건 확인 필요
                          </span>
                        ) : (
                          <span className="text-slate-400">정상</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filtered.length > PAGE_SIZE && (
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="text-slate-600 font-mono tabular-nums">
                {((safePage - 1) * PAGE_SIZE + 1).toLocaleString()}–
                {Math.min(safePage * PAGE_SIZE, filtered.length).toLocaleString()} / 전체{' '}
                {filtered.length.toLocaleString()}건
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>이전</span>
                </button>
                <span className="font-mono tabular-nums text-slate-700 px-1">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span>다음</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : viewMode === 'grouped' ? (
        /* Grouped Overview: Organized by 공익활동형 -> 노인역량활용 -> 공동체사업단 -> 취업알선형, then by Business Unit sorted by Score Desc */
        <div className="space-y-6">
          {groupedSections.map((section) => {
            const quota = quotas[section.program] || 0;
            return (
              <section
                key={section.program}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-[#1E3A5F] text-white flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="text-sm font-bold">{section.program}</h2>
                    <span className="text-xs text-slate-200 tabular-nums">
                      {section.units.length}개 사업단 · 총 {section.totalCount.toLocaleString()}명
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-slate-200">
                    {quota > 0 && <span>모집정원 {quota.toLocaleString()}명</span>}
                    <span>선발유력·확정 {section.selectedCount.toLocaleString()}명</span>
                    <span>평균 {section.avgScore}점</span>
                  </div>
                </div>

                <div className="divide-y divide-slate-200">
                  {section.units.map((unit) => {
                    const isCollapsed = collapsedJobs.has(unit.key);
                    const isAllExpanded =
                      expandedJobs.has(unit.key) || unit.records.length <= DEFAULT_PREVIEW_ROWS;
                    const visibleRows = isAllExpanded
                      ? unit.records
                      : unit.records.slice(0, DEFAULT_PREVIEW_ROWS);
                    const unitAllChecked =
                      visibleRows.length > 0 && visibleRows.every((r) => checkedIds.has(r.id));

                    return (
                      <div key={unit.key}>
                        <div className="px-4 py-2.5 bg-slate-50 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => toggleCollapseUnit(unit.key)}
                              className="inline-flex items-center gap-1.5 text-left hover:text-[#1E3A5F] transition-colors"
                            >
                              {isCollapsed ? (
                                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                              )}
                              <span className="text-xs font-bold text-slate-900">
                                {unit.tabLabel}
                              </span>
                            </button>
                            <span className="text-xs font-mono tabular-nums text-slate-500">
                              {unit.records.length.toLocaleString()}명
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5 text-xs tabular-nums">
                            <span className="text-slate-500 font-mono">
                              선발유력·확정 {unit.selectedCount}명 · 최고 {unit.maxScore}점 · 평균{' '}
                              {unit.avgScore}점
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSelectUnitTab(unit.key)}
                              className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#1E3A5F] rounded hover:bg-[#162C49] whitespace-nowrap"
                            >
                              {unit.tabLabel} 탭 열기
                            </button>
                            {unit.records.length > DEFAULT_PREVIEW_ROWS && !isCollapsed && (
                              <button
                                type="button"
                                onClick={() => toggleExpandRows(unit.key)}
                                className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 whitespace-nowrap"
                              >
                                {isAllExpanded
                                  ? `상위 ${DEFAULT_PREVIEW_ROWS}명`
                                  : `전체 ${unit.records.length}명 펼치기`}
                              </button>
                            )}
                          </div>
                        </div>

                        {!isCollapsed && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left border-collapse">
                              <thead className="bg-white border-b border-slate-200 text-slate-500">
                                <tr>
                                  <th className="px-3 py-2 w-9">
                                    <input
                                      type="checkbox"
                                      checked={unitAllChecked}
                                      onChange={() => toggleUnitSelection(visibleRows)}
                                      aria-label={`${unit.jobName} 표시 목록 전체 선택`}
                                      className="rounded border-slate-300 accent-[#1E3A5F]"
                                    />
                                  </th>
                                  <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                    사업단 순위
                                  </th>
                                  <th className="px-3 py-2 font-semibold whitespace-nowrap">연번</th>
                                  <th className="px-3 py-2 font-semibold whitespace-nowrap">성명</th>
                                  <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                    만나이·성별
                                  </th>
                                  <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                    연락처
                                  </th>
                                  <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                    행정동
                                  </th>
                                  <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                    우대요건
                                  </th>
                                  <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                    면접 점수
                                  </th>
                                  <th className="px-3 py-2 font-semibold text-right whitespace-nowrap">
                                    총점(유형순위)
                                  </th>
                                  <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                    판정 상태
                                  </th>
                                  <th className="px-3 py-2 font-semibold whitespace-nowrap">
                                    점검사항
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {visibleRows.map((rec, rowIdx) => {
                                  const priorityLabels = getPriorityLabels(rec);
                                  return (
                                    <tr
                                      key={rec.id}
                                      onClick={() => onSelectApplicant(rec.id)}
                                      className="h-10 hover:bg-slate-50 cursor-pointer transition-colors"
                                    >
                                      <td
                                        className="px-3 py-2"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checkedIds.has(rec.id)}
                                          onChange={() => toggleRow(rec.id)}
                                          aria-label={`${rec.name} 선택`}
                                          className="rounded border-slate-300 accent-[#1E3A5F]"
                                        />
                                      </td>
                                      <td className="px-3 py-2 font-mono tabular-nums font-semibold text-[#1E3A5F] whitespace-nowrap">
                                        {rowIdx + 1}위
                                      </td>
                                      <td className="px-3 py-2 font-mono tabular-nums text-slate-500">
                                        {rec.rowIndex}
                                      </td>
                                      <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                                        {rec.name}
                                      </td>
                                      <td className="px-3 py-2 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                        {rec.age !== null ? `만 ${rec.age}세` : '-'} · {rec.gender}
                                      </td>
                                      <td className="px-3 py-2 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                        {rec.phone || (
                                          <span className="text-amber-700">미기재</span>
                                        )}
                                      </td>
                                      <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                                        {rec.district}
                                      </td>
                                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap max-w-[180px] truncate">
                                        {priorityLabels || '-'}
                                      </td>
                                      <td className="px-3 py-2 whitespace-nowrap">
                                        {renderInterviewBar(rec)}
                                      </td>
                                      <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                                        <span className="font-semibold text-slate-900">
                                          {rec.totalScore}점
                                        </span>
                                        {rec.programRank !== null && (
                                          <span className="text-slate-400">
                                            {' '}
                                            ({rec.programRank}위)
                                          </span>
                                        )}
                                      </td>
                                      <td
                                        className={`px-3 py-2 whitespace-nowrap ${getStatusTextClass(
                                          rec.finalStatus
                                        )}`}
                                      >
                                        {rec.finalStatus}
                                      </td>
                                      <td className="px-3 py-2 whitespace-nowrap max-w-[180px] truncate">
                                        {rec.issues.length > 0 ? (
                                          <span className="text-amber-700">
                                            {rec.issues.length}건 확인 필요
                                          </span>
                                        ) : (
                                          <span className="text-slate-400">정상</span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        /* Flat High-Density Data Table Mode */
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-3 w-9">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleAllPaged}
                      aria-label="현재 목록 전체 선택"
                      className="rounded border-slate-300 accent-[#1E3A5F]"
                    />
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('rowIndex')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>연번</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>성명</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('age')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>만나이·성별</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">연락처</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">행정동</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">
                    사업유형 · 희망사업
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">우대요건</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('interviewScore')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>면접 점수</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('totalScore')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      <span>총점(순위)</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">판정 상태</th>
                  <th className="px-3 py-3 font-semibold whitespace-nowrap">점검사항</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedRecords.map((rec, idx) => {
                  const priorityLabels = getPriorityLabels(rec);
                  const showGroupHeader =
                    sortMode === 'programScore' || sortMode === 'jobScore';
                  const currentGroupKey =
                    sortMode === 'programScore' ? rec.programType : getUnitKey(rec);
                  const prevRec = idx > 0 ? pagedRecords[idx - 1] : null;
                  const prevGroupKey = prevRec
                    ? sortMode === 'programScore'
                      ? prevRec.programType
                      : getUnitKey(prevRec)
                    : null;
                  const isNewGroup = showGroupHeader && currentGroupKey !== prevGroupKey;
                  const groupCount = groupCounts.get(currentGroupKey) ?? 0;

                  return (
                    <React.Fragment key={rec.id}>
                      {isNewGroup && (
                        <tr className="bg-slate-50/90 border-y border-slate-200">
                          <td colSpan={12} className="px-3 py-2 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-[#1E3A5F]">
                                {sortMode === 'programScore'
                                  ? rec.programType
                                  : `${getShortProgramLabel(rec.programType)}-${
                                      (rec.desiredJob || '').trim() || '세부 미기재'
                                    }`}
                              </span>
                              <span className="font-mono tabular-nums text-slate-500">
                                {groupCount.toLocaleString()}명 · 점수 높은순
                              </span>
                            </div>
                          </td>
                        </tr>
                      )}
                      <tr
                        onClick={() => onSelectApplicant(rec.id)}
                        className="h-10 hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td
                          className="px-3 py-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={checkedIds.has(rec.id)}
                            onChange={() => toggleRow(rec.id)}
                            aria-label={`${rec.name} 선택`}
                            className="rounded border-slate-300 accent-[#1E3A5F]"
                          />
                        </td>
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-500">
                          {rec.rowIndex}
                        </td>
                        <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                          {rec.name}
                        </td>
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {rec.age !== null ? `만 ${rec.age}세` : '-'} · {rec.gender}
                        </td>
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {rec.phone || <span className="text-amber-700">미기재</span>}
                        </td>
                        <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                          {rec.district}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap max-w-[220px] truncate">
                          <span className="font-medium text-slate-900">{rec.programType}</span>
                          {rec.desiredJob && (
                            <span className="text-slate-500"> · {rec.desiredJob}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-600 whitespace-nowrap max-w-[180px] truncate">
                          {priorityLabels || '-'}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {renderInterviewBar(rec)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="font-semibold text-slate-900">{rec.totalScore}점</span>
                          {rec.programRank !== null && (
                            <span className="text-slate-400"> ({rec.programRank}위)</span>
                          )}
                        </td>
                        <td
                          className={`px-3 py-2 whitespace-nowrap ${getStatusTextClass(
                            rec.finalStatus
                          )}`}
                        >
                          {rec.finalStatus}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap max-w-[180px] truncate">
                          {rec.issues.length > 0 ? (
                            <span className="text-amber-700">
                              {rec.issues.length}건 확인 필요
                            </span>
                          ) : (
                            <span className="text-slate-400">정상</span>
                          )}
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filtered.length > PAGE_SIZE && (
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="text-slate-600 font-mono tabular-nums">
                {((safePage - 1) * PAGE_SIZE + 1).toLocaleString()}–
                {Math.min(safePage * PAGE_SIZE, filtered.length).toLocaleString()} / 전체{' '}
                {filtered.length.toLocaleString()}건
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>이전</span>
                </button>
                <span className="font-mono tabular-nums text-slate-700 px-1">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span>다음</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
