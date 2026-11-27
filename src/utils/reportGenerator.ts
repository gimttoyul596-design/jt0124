import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Legend,
  LinearScale,
} from 'chart.js';
import { jsPDF } from 'jspdf';
import { AnalyticsSummary, ProgramType } from '../types/applicant';

Chart.register(
  BarController,
  BarElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Legend
);

const REPORT_FONT =
  '"Plus Jakarta Sans", "Noto Sans KR", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const REPORT_MONO =
  '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

const PROGRAM_COLORS: Record<ProgramType, string> = {
  공익활동형: '#1E3A5F',
  노인역량활용: '#2563EB',
  공동체사업단: '#0D9488',
  취업알선형: '#64748B',
  미분류: '#CBD5E1',
};

export interface ReportOptions {
  title: string;
  summaryText: string;
  datasetName?: string;
  includeTable: boolean;
  includeCharts: boolean;
}

export function generateExecutiveSummaryText(
  analytics: AnalyticsSummary,
  datasetName?: string
): string {
  const totalQuota = analytics.programStats.reduce((s, p) => s + p.quota, 0);
  const compRate =
    totalQuota > 0 ? (analytics.activeCount / totalQuota).toFixed(2) : '-';
  const selectedTotal =
    analytics.statusCounts['선발 확정'] + analytics.statusCounts['선발 유력'];
  const waitlistTotal = analytics.statusCounts['예비 대기'];

  const totalGender =
    analytics.genderCounts.여 +
    analytics.genderCounts.남 +
    analytics.genderCounts.미상;
  const femalePct =
    totalGender > 0
      ? Math.round((analytics.genderCounts.여 / totalGender) * 1000) / 10
      : 0;
  const malePct =
    totalGender > 0
      ? Math.round((analytics.genderCounts.남 / totalGender) * 1000) / 10
      : 0;

  const topAgeGroup = [...analytics.ageGroups].sort((a, b) => b.total - a.total)[0];
  const topProgByRate = [...analytics.programStats]
    .filter((p) => p.quota > 0)
    .sort((a, b) => b.competitionRate - a.competitionRate)[0];
  const topJob = analytics.desiredJobStats[0];
  const topDistricts = analytics.districtStats
    .slice(0, 3)
    .map((d) => `${d.district}(${d.count}명)`)
    .join(', ');

  const lines: string[] = [
    `1. 접수 및 선발 규모: 총 접수 ${analytics.totalCount.toLocaleString()}건 중 중복 제외 유효 신청자는 ${analytics.activeCount.toLocaleString()}명이며, 모집정원(${totalQuota.toLocaleString()}명) 대비 평균 경쟁률은 ${compRate}:1입니다. 현재 선발 유력·확정 인원은 ${selectedTotal.toLocaleString()}명, 예비 대기 인원은 ${waitlistTotal.toLocaleString()}명입니다.`,
    `2. 연령·성별 특성: 유효 신청자의 평균 연령은 만 ${analytics.averageAge}세이며, 성비는 여성 ${femalePct}%(${analytics.genderCounts.여.toLocaleString()}명), 남성 ${malePct}%(${analytics.genderCounts.남.toLocaleString()}명)입니다.${topAgeGroup ? ` 최다 신청 연령대는 '${topAgeGroup.label}'(${topAgeGroup.total.toLocaleString()}명) 구간입니다.` : ''}`,
    `3. 유형·직종 및 지역 분포: ${topProgByRate ? `'${topProgByRate.program}' 유형이 ${topProgByRate.competitionRate.toFixed(2)}:1로 가장 높은 경쟁률을 기록했으며,` : ''} ${topJob ? `선호 직종은 '${topJob.job}'(${topJob.count.toLocaleString()}명, ${topJob.percentage}%)이 최다입니다.` : ''} 주요 지원 지역은 ${topDistricts || '미확인'} 순으로 집계되었습니다.`,
    `4. 행정 점검 현황: 중복 신청 의심 ${analytics.duplicateGroupCount}그룹, 자격·형식 점검 대상 ${analytics.issueCount.toLocaleString()}건이 탐지되었으며${datasetName ? ` (${datasetName} 기준)` : ''}, 자동 표준화 정제 ${analytics.normalizedCount.toLocaleString()}건이 반영되었습니다.`,
  ];

  return lines.join('\n');
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  paragraphs.forEach((para) => {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      return;
    }

    let current = '';
    const tokens = trimmed.split(/(\s+)/);
    for (const token of tokens) {
      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else if (current.trim().length > 0) {
        lines.push(current.trimEnd());
        current = token.trimStart();
      } else {
        // Long unbroken word/token: split char by char
        for (const ch of token) {
          if (ctx.measureText(current + ch).width <= maxWidth) {
            current += ch;
          } else {
            if (current) lines.push(current);
            current = ch;
          }
        }
      }
    }
    if (current.trim().length > 0) {
      lines.push(current.trimEnd());
    }
  });

  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderOffscreenAgeChart(
  analytics: AnalyticsSummary,
  width: number,
  height: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const datasets = [
    {
      label: '여성',
      data: analytics.ageGroups.map((g) => g.female),
      backgroundColor: '#1E3A5F',
      borderRadius: 3,
      barPercentage: 0.65,
    },
    {
      label: '남성',
      data: analytics.ageGroups.map((g) => g.male),
      backgroundColor: '#64748B',
      borderRadius: 3,
      barPercentage: 0.65,
    },
  ];
  if (analytics.ageGroups.some((g) => g.unknown > 0)) {
    datasets.push({
      label: '미상',
      data: analytics.ageGroups.map((g) => g.unknown),
      backgroundColor: '#CBD5E1',
      borderRadius: 3,
      barPercentage: 0.65,
    });
  }

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: analytics.ageGroups.map((g) => g.label),
      datasets,
    },
    options: {
      responsive: false,
      animation: false,
      devicePixelRatio: 2,
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: {
            boxWidth: 10,
            boxHeight: 10,
            color: '#475569',
            font: { family: REPORT_FONT, size: 11, weight: 600 },
          },
        },
        tooltip: { enabled: false },
      },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          border: { color: '#E2E8F0' },
          ticks: { color: '#334155', font: { family: REPORT_FONT, size: 11 } },
        },
        y: {
          stacked: true,
          beginAtZero: true,
          border: { display: false },
          grid: { color: '#F1F5F9' },
          ticks: {
            precision: 0,
            color: '#64748B',
            font: { family: REPORT_FONT, size: 10 },
            callback: (v) => `${v}명`,
          },
        },
      },
    },
  });

  // Chart renders synchronously when animation: false, then caller draws and destroys
  chart.update('none');
  // Keep reference on canvas element so caller can destroy after drawImage
  (canvas as HTMLCanvasElement & { __chart?: Chart }).__chart = chart;
  return canvas;
}

function renderOffscreenJobsChart(
  analytics: AnalyticsSummary,
  width: number,
  height: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const topJobs = analytics.desiredJobStats.slice(0, 7);

  const chart = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: topJobs.map((j) =>
        j.job.length > 14 ? `${j.job.slice(0, 14)}…` : j.job
      ),
      datasets: [
        {
          label: '신청 인원',
          data: topJobs.map((j) => j.count),
          backgroundColor: topJobs.map((j) => PROGRAM_COLORS[j.program] || '#1E3A5F'),
          borderRadius: 3,
          barPercentage: 0.65,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: false,
      animation: false,
      devicePixelRatio: 2,
      plugins: {
        legend: { display: false },
        tooltip: { enabled: false },
      },
      scales: {
        x: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: '#F1F5F9' },
          ticks: {
            precision: 0,
            color: '#64748B',
            font: { family: REPORT_FONT, size: 10 },
            callback: (v) => `${v}명`,
          },
        },
        y: {
          grid: { display: false },
          border: { color: '#E2E8F0' },
          ticks: { color: '#1E293B', font: { family: REPORT_FONT, size: 11 } },
        },
      },
    },
  });

  chart.update('none');
  (canvas as HTMLCanvasElement & { __chart?: Chart }).__chart = chart;
  return canvas;
}

function renderOffscreenDistrictChart(
  analytics: AnalyticsSummary,
  width: number,
  height: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const topDistricts = analytics.districtStats.slice(0, 12);

  const chart = new Chart(canvas, {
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
          barPercentage: 0.58,
        },
      ],
    },
    options: {
      responsive: false,
      animation: false,
      devicePixelRatio: 2,
      plugins: {
        legend: { display: false },
        tooltip: { enabled: false },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { color: '#E2E8F0' },
          ticks: { color: '#334155', font: { family: REPORT_FONT, size: 11 } },
        },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: '#F1F5F9' },
          ticks: {
            precision: 0,
            color: '#64748B',
            font: { family: REPORT_FONT, size: 10 },
            callback: (v) => `${v}명`,
          },
        },
      },
    },
  });

  chart.update('none');
  (canvas as HTMLCanvasElement & { __chart?: Chart }).__chart = chart;
  return canvas;
}

export async function renderReportCanvas(
  analytics: AnalyticsSummary,
  options: ReportOptions
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const PAGE_W = 1240;
  const PAD_X = 64;
  const CONTENT_W = PAGE_W - PAD_X * 2; // 1112

  // Measure summary lines first so canvas height fits cleanly without clipping
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d')!;
  mCtx.font = `400 17px ${REPORT_FONT}`;
  const summaryLines = wrapTextLines(
    mCtx,
    options.summaryText.trim() || '요약 내용이 입력되지 않았습니다.',
    CONTENT_W - 44
  );
  const lineH = 27;
  const summaryBoxH = Math.max(104, summaryLines.length * lineH + 44);

  const tableSectionH = options.includeTable
    ? 60 + 40 + analytics.programStats.length * 38 + 24
    : 0;
  const chartSectionH = options.includeCharts ? 640 : 0;

  const computedHeight =
    170 + // header
    summaryBoxH +
    28 +
    118 + // KPI strip
    28 +
    (options.includeTable ? tableSectionH + 24 : 0) +
    (options.includeCharts ? chartSectionH + 20 : 0) +
    74; // footer

  const PAGE_H = Math.max(1754, computedHeight); // minimum A4 ratio (1240x1754)

  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d')!;

  // White background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Top institutional accent rule
  ctx.fillStyle = '#1E3A5F';
  ctx.fillRect(0, 0, PAGE_W, 8);

  let y = 44;

  // Report Header
  ctx.fillStyle = '#475569';
  ctx.font = `600 13px ${REPORT_FONT}`;
  ctx.fillText('천안시 노인일자리 및 사회활동 지원사업 신청 DB 분석', PAD_X, y);

  const generatedAt = new Date().toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  ctx.textAlign = 'right';
  ctx.font = `400 13px ${REPORT_MONO}`;
  ctx.fillStyle = '#64748B';
  ctx.fillText(`생성일시: ${generatedAt}`, PAGE_W - PAD_X, y);
  ctx.textAlign = 'left';

  y += 38;
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 30px ${REPORT_FONT}`;
  ctx.fillText(options.title.trim() || '노인일자리 신청 DB 분석 보고서', PAD_X, y);

  if (options.datasetName) {
    y += 26;
    ctx.fillStyle = '#64748B';
    ctx.font = `400 13px ${REPORT_FONT}`;
    ctx.fillText(`분석 대상 파일: ${options.datasetName}`, PAD_X, y);
  }

  y += 18;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD_X, y);
  ctx.lineTo(PAGE_W - PAD_X, y);
  ctx.stroke();

  y += 26;

  // Executive Summary Box
  drawRoundedRect(ctx, PAD_X, y, CONTENT_W, summaryBoxH, 8);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#1E3A5F';
  ctx.font = `700 15px ${REPORT_FONT}`;
  ctx.fillText('핵심 분석 요약', PAD_X + 22, y + 28);

  ctx.fillStyle = '#1E293B';
  ctx.font = `400 16px ${REPORT_FONT}`;
  summaryLines.forEach((line, idx) => {
    ctx.fillText(line, PAD_X + 22, y + 58 + idx * lineH);
  });

  y += summaryBoxH + 26;

  // 5-Column KPI Strip
  const totalQuota = analytics.programStats.reduce((s, p) => s + p.quota, 0);
  const compRate =
    totalQuota > 0 ? (analytics.activeCount / totalQuota).toFixed(2) : '-';
  const selectedCount =
    analytics.statusCounts['선발 확정'] + analytics.statusCounts['선발 유력'];
  const pensionRate =
    analytics.priorityStats.basicPensionTargetCount > 0
      ? Math.round(
          (analytics.priorityStats.basicPensionCount /
            analytics.priorityStats.basicPensionTargetCount) *
            100
        )
      : 0;

  const kpis = [
    {
      label: '유효 신청자 (중복 제외)',
      value: `${analytics.activeCount.toLocaleString()}명`,
      sub: `총 접수 ${analytics.totalCount.toLocaleString()}건 · 경쟁률 ${compRate}:1`,
      color: '#0F172A',
    },
    {
      label: '평균 연령 · 성비',
      value: `만 ${analytics.averageAge}세`,
      sub: `여 ${analytics.genderCounts.여.toLocaleString()} · 남 ${analytics.genderCounts.남.toLocaleString()}`,
      color: '#0F172A',
    },
    {
      label: '선발 유력 · 확정',
      value: `${selectedCount.toLocaleString()}명`,
      sub: `예비 대기 ${analytics.statusCounts['예비 대기'].toLocaleString()}명`,
      color: '#1E3A5F',
    },
    {
      label: '중복 · 자격 점검',
      value: `${analytics.issueCount.toLocaleString()}건`,
      sub: `중복 ${analytics.duplicateGroupCount}그룹 · 정제 ${analytics.normalizedCount}건`,
      color: analytics.issueCount > 0 ? '#B45309' : '#047857',
    },
    {
      label: '취약계층 · 기초연금',
      value: `${pensionRate}%`,
      sub: `독거 ${analytics.priorityStats.singleHouseholdCount} · 저소득 ${analytics.priorityStats.lowIncomeCount}`,
      color: '#0F172A',
    },
  ];

  const kpiH = 112;
  drawRoundedRect(ctx, PAD_X, y, CONTENT_W, kpiH, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.stroke();

  const colW = CONTENT_W / kpis.length;
  kpis.forEach((kpi, idx) => {
    const kx = PAD_X + idx * colW;
    if (idx > 0) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(kx, y + 14);
      ctx.lineTo(kx, y + kpiH - 14);
      ctx.stroke();
    }
    ctx.fillStyle = '#64748B';
    ctx.font = `600 12px ${REPORT_FONT}`;
    ctx.fillText(kpi.label, kx + 18, y + 28);

    ctx.fillStyle = kpi.color;
    ctx.font = `700 24px ${REPORT_MONO}`;
    ctx.fillText(kpi.value, kx + 18, y + 64);

    ctx.fillStyle = '#64748B';
    ctx.font = `400 11px ${REPORT_FONT}`;
    ctx.fillText(kpi.sub, kx + 18, y + 90);
  });

  y += kpiH + 28;

  // Program Table
  if (options.includeTable) {
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 17px ${REPORT_FONT}`;
    ctx.fillText('사업유형별 정원 대비 경쟁률 및 판정 현황', PAD_X, y + 18);
    y += 32;

    const rowH = 38;
    const headerH = 38;
    const tblH = headerH + analytics.programStats.length * rowH;

    drawRoundedRect(ctx, PAD_X, y, CONTENT_W, tblH, 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();

    // Header bar
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(PAD_X + 1, y + 1, CONTENT_W - 2, headerH - 1);
    ctx.strokeStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(PAD_X, y + headerH);
    ctx.lineTo(PAD_X + CONTENT_W, y + headerH);
    ctx.stroke();

    const cols = [
      { label: '사업유형', x: PAD_X + 20, align: 'left' as const },
      { label: '신청 인원', x: PAD_X + 340, align: 'right' as const },
      { label: '모집 정원', x: PAD_X + 490, align: 'right' as const },
      { label: '경쟁률', x: PAD_X + 640, align: 'right' as const },
      { label: '선발 유력·확정', x: PAD_X + 810, align: 'right' as const },
      { label: '예비 대기', x: PAD_X + 950, align: 'right' as const },
      { label: '평균 점수', x: PAD_X + CONTENT_W - 20, align: 'right' as const },
    ];

    ctx.fillStyle = '#475569';
    ctx.font = `600 13px ${REPORT_FONT}`;
    cols.forEach((c) => {
      ctx.textAlign = c.align;
      ctx.fillText(c.label, c.x, y + 24);
    });

    analytics.programStats.forEach((stat, rIdx) => {
      const ry = y + headerH + rIdx * rowH;
      if (rIdx > 0) {
        ctx.strokeStyle = '#F1F5F9';
        ctx.beginPath();
        ctx.moveTo(PAD_X, ry);
        ctx.lineTo(PAD_X + CONTENT_W, ry);
        ctx.stroke();
      }
      ctx.fillStyle = '#0F172A';
      ctx.font = `600 13px ${REPORT_FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(stat.program, cols[0].x, ry + 24);

      ctx.font = `500 13px ${REPORT_MONO}`;
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'right';
      ctx.fillText(`${stat.count.toLocaleString()}명`, cols[1].x, ry + 24);
      ctx.fillText(`${stat.quota.toLocaleString()}명`, cols[2].x, ry + 24);
      ctx.fillStyle = stat.competitionRate >= 1.5 ? '#1E3A5F' : '#334155';
      ctx.fillText(
        stat.quota > 0 ? `${stat.competitionRate.toFixed(2)}:1` : '-',
        cols[3].x,
        ry + 24
      );
      ctx.fillStyle = '#1E3A5F';
      ctx.fillText(`${stat.selectedCount.toLocaleString()}명`, cols[4].x, ry + 24);
      ctx.fillStyle = '#475569';
      ctx.fillText(`${stat.waitlistCount.toLocaleString()}명`, cols[5].x, ry + 24);
      ctx.fillText(`${stat.avgScore}점`, cols[6].x, ry + 24);
    });

    ctx.textAlign = 'left';
    y += tblH + 28;
  }

  // Charts Section
  if (options.includeCharts) {
    const halfW = (CONTENT_W - 24) / 2; // 544
    const topChartH = 290;

    // Age Distribution Card
    drawRoundedRect(ctx, PAD_X, y, halfW, topChartH, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 15px ${REPORT_FONT}`;
    ctx.fillText('연령대별 · 성별 신청 분포', PAD_X + 20, y + 28);

    const ageCanvas = renderOffscreenAgeChart(analytics, halfW - 36, topChartH - 54);
    ctx.drawImage(ageCanvas, PAD_X + 18, y + 42, halfW - 36, topChartH - 54);
    (ageCanvas as HTMLCanvasElement & { __chart?: Chart }).__chart?.destroy();

    // Preferred Jobs Card
    const rightX = PAD_X + halfW + 24;
    drawRoundedRect(ctx, rightX, y, halfW, topChartH, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 15px ${REPORT_FONT}`;
    ctx.fillText('선호 직종별 신청 현황 (상위 7개)', rightX + 20, y + 28);

    const jobsCanvas = renderOffscreenJobsChart(analytics, halfW - 36, topChartH - 54);
    ctx.drawImage(jobsCanvas, rightX + 18, y + 42, halfW - 36, topChartH - 54);
    (jobsCanvas as HTMLCanvasElement & { __chart?: Chart }).__chart?.destroy();

    y += topChartH + 24;

    // District Support Card (Full Width)
    const distChartH = 290;
    drawRoundedRect(ctx, PAD_X, y, CONTENT_W, distChartH, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 15px ${REPORT_FONT}`;
    ctx.fillText('지역별(행정동) 지원 현황 (상위 12개 지역)', PAD_X + 20, y + 28);

    const distCanvas = renderOffscreenDistrictChart(
      analytics,
      CONTENT_W - 36,
      distChartH - 54
    );
    ctx.drawImage(distCanvas, PAD_X + 18, y + 42, CONTENT_W - 36, distChartH - 54);
    (distCanvas as HTMLCanvasElement & { __chart?: Chart }).__chart?.destroy();

    y += distChartH + 24;
  }

  // Footer
  const footerY = PAGE_H - 36;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, footerY - 22);
  ctx.lineTo(PAGE_W - PAD_X, footerY - 22);
  ctx.stroke();

  ctx.fillStyle = '#94A3B8';
  ctx.font = `400 12px ${REPORT_FONT}`;
  ctx.fillText('천안시 노인일자리 신청 DB 분석 보고서', PAD_X, footerY);
  ctx.textAlign = 'right';
  ctx.font = `400 12px ${REPORT_MONO}`;
  ctx.fillText('Page 1 / 1', PAGE_W - PAD_X, footerY);
  ctx.textAlign = 'left';

  return canvas;
}

export async function downloadReportAsPng(
  analytics: AnalyticsSummary,
  options: ReportOptions
): Promise<void> {
  const canvas = await renderReportCanvas(analytics, options);
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  link.href = dataUrl;
  link.download = `노인일자리_분석보고서_${today}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadReportAsPdf(
  analytics: AnalyticsSummary,
  options: ReportOptions
): Promise<void> {
  const canvas = await renderReportCanvas(analytics, options);
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const imgRatio = canvas.height / canvas.width;
  let renderW = pageWidth;
  let renderH = renderW * imgRatio;

  if (renderH > pageHeight) {
    renderH = pageHeight;
    renderW = renderH / imgRatio;
  }

  const offsetX = (pageWidth - renderW) / 2;
  pdf.addImage(imgData, 'PNG', offsetX, 0, renderW, renderH, undefined, 'FAST');

  const today = new Date().toISOString().slice(0, 10);
  pdf.save(`노인일자리_분석보고서_${today}.pdf`);
}
