import React, { useEffect, useRef } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  ChartConfiguration,
  DoughnutController,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { AnalyticsSummary, ProgramType } from '../../types/applicant';

Chart.register(
  BarController,
  BarElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);

const CHART_FONT_FAMILY =
  '"Plus Jakarta Sans", "Noto Sans KR", -apple-system, BlinkMacSystemFont, sans-serif';

interface AgeDistributionChartProps {
  ageGroups: AnalyticsSummary['ageGroups'];
  stacked: boolean;
}

export const AgeDistributionChart: React.FC<AgeDistributionChartProps> = ({
  ageGroups,
  stacked,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const hasUnknown = ageGroups.some((g) => g.unknown > 0);
    const datasets: ChartConfiguration<'bar'>['data']['datasets'] = [
      {
        label: '여성',
        data: ageGroups.map((g) => g.female),
        backgroundColor: '#1E3A5F',
        borderRadius: 3,
        barPercentage: 0.68,
        categoryPercentage: 0.75,
      },
      {
        label: '남성',
        data: ageGroups.map((g) => g.male),
        backgroundColor: '#64748B',
        borderRadius: 3,
        barPercentage: 0.68,
        categoryPercentage: 0.75,
      },
    ];

    if (hasUnknown) {
      datasets.push({
        label: '성별 미상',
        data: ageGroups.map((g) => g.unknown),
        backgroundColor: '#CBD5E1',
        borderRadius: 3,
        barPercentage: 0.68,
        categoryPercentage: 0.75,
      });
    }

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: ageGroups.map((g) => g.label),
        datasets,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              boxWidth: 10,
              boxHeight: 10,
              useBorderRadius: true,
              borderRadius: 2,
              color: '#475569',
              font: { family: CHART_FONT_FAMILY, size: 12, weight: 500 },
            },
          },
          tooltip: {
            backgroundColor: '#0F172A',
            titleFont: { family: CHART_FONT_FAMILY, size: 12, weight: 600 },
            bodyFont: { family: CHART_FONT_FAMILY, size: 12 },
            padding: 10,
            cornerRadius: 6,
            callbacks: {
              footer: (items) => {
                const sum = items.reduce((acc, item) => acc + (item.parsed.y || 0), 0);
                return `구간 합계: ${sum}명`;
              },
            },
          },
        },
        scales: {
          x: {
            stacked,
            grid: { display: false },
            border: { color: '#E2E8F0' },
            ticks: {
              color: '#334155',
              font: { family: CHART_FONT_FAMILY, size: 12, weight: 500 },
            },
          },
          y: {
            stacked,
            beginAtZero: true,
            border: { display: false },
            grid: { color: '#F1F5F9' },
            ticks: {
              precision: 0,
              color: '#64748B',
              font: { family: CHART_FONT_FAMILY, size: 11 },
              callback: (val) => `${val}명`,
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [ageGroups, stacked]);

  return (
    <div className="relative h-64 w-full">
      <canvas ref={canvasRef} aria-label="신청자 연령대별 성별 분포 차트" />
    </div>
  );
};

interface PreferredJobsChartProps {
  desiredJobStats: AnalyticsSummary['desiredJobStats'];
  programStats: AnalyticsSummary['programStats'];
  mode: 'jobs' | 'programs';
  onSelectJob?: (job: string) => void;
  onSelectProgram?: (program: ProgramType) => void;
}

const PROGRAM_COLORS: Record<ProgramType, string> = {
  공익활동형: '#1E3A5F',
  노인역량활용: '#2563EB',
  공동체사업단: '#0D9488',
  취업알선형: '#64748B',
  미분류: '#CBD5E1',
};

export const PreferredJobsChart: React.FC<PreferredJobsChartProps> = ({
  desiredJobStats,
  programStats,
  mode,
  onSelectJob,
  onSelectProgram,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    if (mode === 'jobs') {
      const topJobs = desiredJobStats.slice(0, 9);
      chartRef.current = new Chart(canvas, {
        type: 'bar',
        data: {
          labels: topJobs.map((j) => j.job),
          datasets: [
            {
              label: '신청 인원',
              data: topJobs.map((j) => j.count),
              backgroundColor: topJobs.map((j) => PROGRAM_COLORS[j.program] || '#1E3A5F'),
              borderRadius: 3,
              barPercentage: 0.68,
            },
          ],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          onClick: (_event, elements) => {
            if (elements.length > 0 && onSelectJob) {
              const idx = elements[0].index;
              if (topJobs[idx]) onSelectJob(topJobs[idx].job);
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0F172A',
              titleFont: { family: CHART_FONT_FAMILY, size: 12, weight: 600 },
              bodyFont: { family: CHART_FONT_FAMILY, size: 12 },
              padding: 10,
              cornerRadius: 6,
              callbacks: {
                label: (ctx) => {
                  const item = topJobs[ctx.dataIndex];
                  return `${item.program} · ${item.count}명 (${item.percentage}%)`;
                },
              },
            },
          },
          scales: {
            x: {
              beginAtZero: true,
              border: { display: false },
              grid: { color: '#F1F5F9' },
              ticks: {
                precision: 0,
                color: '#64748B',
                font: { family: CHART_FONT_FAMILY, size: 11 },
                callback: (val) => `${val}명`,
              },
            },
            y: {
              grid: { display: false },
              border: { color: '#E2E8F0' },
              ticks: {
                color: '#1E293B',
                font: { family: CHART_FONT_FAMILY, size: 12, weight: 500 },
              },
            },
          },
        },
      });
    } else {
      chartRef.current = new Chart(canvas, {
        type: 'doughnut',
        data: {
          labels: programStats.map((p) => p.program),
          datasets: [
            {
              data: programStats.map((p) => p.count),
              backgroundColor: programStats.map(
                (p) => PROGRAM_COLORS[p.program] || '#64748B'
              ),
              borderColor: '#FFFFFF',
              borderWidth: 2,
              hoverOffset: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          onClick: (_event, elements) => {
            if (elements.length > 0 && onSelectProgram) {
              const idx = elements[0].index;
              if (programStats[idx]) onSelectProgram(programStats[idx].program);
            }
          },
          plugins: {
            legend: {
              position: 'right',
              labels: {
                boxWidth: 10,
                boxHeight: 10,
                padding: 14,
                color: '#334155',
                font: { family: CHART_FONT_FAMILY, size: 12, weight: 500 },
              },
            },
            tooltip: {
              backgroundColor: '#0F172A',
              titleFont: { family: CHART_FONT_FAMILY, size: 12, weight: 600 },
              bodyFont: { family: CHART_FONT_FAMILY, size: 12 },
              padding: 10,
              cornerRadius: 6,
              callbacks: {
                label: (ctx) => {
                  const total = programStats.reduce((s, p) => s + p.count, 0);
                  const val = ctx.parsed || 0;
                  const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                  return ` ${val}명 (${pct}%)`;
                },
              },
            },
          },
        },
      });
    }

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [desiredJobStats, programStats, mode, onSelectJob, onSelectProgram]);

  return (
    <div className="relative h-64 w-full cursor-pointer">
      <canvas
        ref={canvasRef}
        aria-label={mode === 'jobs' ? '선호 직종별 신청 현황 차트' : '사업유형별 신청 비중 차트'}
      />
    </div>
  );
};

interface DistrictSupportChartProps {
  districtStats: AnalyticsSummary['districtStats'];
  onSelectDistrict?: (district: string) => void;
}

export const DistrictSupportChart: React.FC<DistrictSupportChartProps> = ({
  districtStats,
  onSelectDistrict,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const topDistricts = districtStats.slice(0, 12);

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: topDistricts.map((d) => d.district),
        datasets: [
          {
            label: '지원자 수',
            data: topDistricts.map((d) => d.count),
            backgroundColor: topDistricts.map((_, i) =>
              i < 3 ? '#1E3A5F' : '#475569'
            ),
            borderRadius: 3,
            barPercentage: 0.62,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_event, elements) => {
          if (elements.length > 0 && onSelectDistrict) {
            const idx = elements[0].index;
            if (topDistricts[idx]) onSelectDistrict(topDistricts[idx].district);
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0F172A',
            titleFont: { family: CHART_FONT_FAMILY, size: 12, weight: 600 },
            bodyFont: { family: CHART_FONT_FAMILY, size: 12 },
            padding: 10,
            cornerRadius: 6,
            callbacks: {
              label: (ctx) => {
                const item = topDistricts[ctx.dataIndex];
                return `신청 인원: ${item.count}명 (전체의 ${item.percentage}%)`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: '#E2E8F0' },
            ticks: {
              color: '#334155',
              font: { family: CHART_FONT_FAMILY, size: 12, weight: 500 },
            },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: '#F1F5F9' },
            ticks: {
              precision: 0,
              color: '#64748B',
              font: { family: CHART_FONT_FAMILY, size: 11 },
              callback: (val) => `${val}명`,
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [districtStats, onSelectDistrict]);

  return (
    <div className="relative h-64 w-full cursor-pointer">
      <canvas ref={canvasRef} aria-label="지역별 노인일자리 지원 현황 차트" />
    </div>
  );
};
