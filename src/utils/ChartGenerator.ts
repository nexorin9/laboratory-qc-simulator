import { ControlLimits, createControlLimits } from '../rules/WestgardRules';

/**
 * 质控数据点接口
 */
export interface QCDataPoint {
  run: number;
  value: number;
  date?: string;
  time?: string;
}

/**
 * 规则 violations 接口
 */
export interface RuleViolation {
  runIndex: number;
  value: number;
  rule: string;
  message: string;
}

/**
 * 质控图配置接口
 */
export interface ChartConfig {
  canvasId: string;
  title: string;
  testData: QCDataPoint[];
  mean: number;
  sd: number;
  violations?: RuleViolation[];
  showWestgardLines: boolean;
  targets?: { label: string; value: number }[];
}

/**
 * 统计信息接口
 */
export interface Statistics {
  mean: number;
  sd: number;
  cv: number;
  min: number;
  max: number;
  count: number;
  controlLimits: ControlLimits;
}

/**
 * 创建质控数据的统计信息
 */
export function createStatistics(data: QCDataPoint[], mean: number, sd: number): Statistics {
  const values = data.map(d => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const cv = (sd / mean) * 100;

  return {
    mean,
    sd,
    cv,
    min,
    max,
    count: values.length,
    controlLimits: createControlLimits(mean, sd)
  };
}

/**
 * 生成 Chart.js 配置对象（用于 CDN 方式引入）
 * 返回配置字符串和 HTML 模板字符串
 */
export function generateChartConfig(config: ChartConfig): { html: string; script: string } {
  const { canvasId, title, testData, mean, sd, violations, showWestgardLines, targets } = config;

  // 计算控制限
  const twoSD = sd * 2;
  const threeSD = sd * 3;

  // 准备数据
  const labels = testData.map((d, i) => `Run ${d.run}`);
  const data = testData.map(d => d.value);

  // 准备违反规则的点（标记为红色）
  const violationRuns = new Set(violations?.map(v => v.runIndex) || []);
  const pointColors = testData.map((d, i) => {
    if (violationRuns.has(i)) {return 'rgb(255, 99, 132)';}
    if (showWestgardLines) {
      // 检查是否在±2SD或±3SD之外
      const diff = d.value - mean;
      if (Math.abs(diff) > threeSD) {return 'rgb(255, 0, 0)';}
      if (Math.abs(diff) > twoSD) {return 'rgb(255, 159, 64)';}
    }
    return 'rgb(54, 162, 235)';
  });

  // 准备控制限线数据
  const centerLine = testData.map(() => mean);
  const twoSDPlusLine = testData.map(() => mean + twoSD);
  const twoSDMinusLine = testData.map(() => mean - twoSD);
  const threeSDPlusLine = testData.map(() => mean + threeSD);
  const threeSDMinusLine = testData.map(() => mean - threeSD);

  // 目标线数据
  const targetLines = targets?.map(t => testData.map(() => t.value)) || [];

  const html = `
<div class="chart-container" style="position: relative; height: 500px; width: 100%;">
  <h3>${title}</h3>
  <canvas id="${canvasId}"></canvas>
  <div class="chart-legend">
    <span style="color: rgb(54, 162, 235)">● 正常值</span>
    <span style="color: rgb(255, 159, 64)">● ±2SD</span>
    <span style="color: rgb(255, 99, 132)">● ±3SD / 违反规则</span>
  </div>
</div>
`;

  const script = `
// 质控图数据
const ${canvasId}_labels = ${JSON.stringify(labels)};
const ${canvasId}_data = ${JSON.stringify(data)};
const ${canvasId}_pointColors = ${JSON.stringify(pointColors)};

// 控制限线数据
const ${canvasId}_centerLine = ${JSON.stringify(centerLine)};
const ${canvasId}_twoSDPlus = ${JSON.stringify(twoSDPlusLine)};
const ${canvasId}_twoSDMinus = ${JSON.stringify(twoSDMinusLine)};
const ${canvasId}_threeSDPlus = ${JSON.stringify(threeSDPlusLine)};
const ${canvasId}_threeSDMinus = ${JSON.stringify(threeSDMinusLine)};

// 目标线数据
${targetLines.map((t, i) => `const ${canvasId}_targetLine${i} = ${JSON.stringify(t)};`).join('\n')}
${targets ? targets.map((t, i) => `const ${canvasId}_targetLabel${i} = "${t.label}";`).join('\n') : ''}

// 创建质控图
function create${canvasId}() {
  const ctx = document.getElementById('${canvasId}').getContext('2d');

  // 准备数据集
  const datasets = [
    {
      label: '质控值',
      data: ${canvasId}_data,
      borderColor: 'rgb(54, 162, 235)',
      backgroundColor: ${canvasId}_pointColors,
      pointRadius: 5,
      pointHoverRadius: 7,
      borderWidth: 1,
      tension: 0.3,
      fill: false
    },
    {
      label: '均值',
      data: ${canvasId}_centerLine,
      borderColor: 'rgb(0, 0, 0)',
      borderWidth: 2,
      borderDash: [5, 5],
      pointRadius: 0,
      tension: 0
    }
  ];

  ${showWestgardLines ? `
  // 添加±2SD线
  datasets.push(
    {
      label: '+2SD',
      data: ${canvasId}_twoSDPlus,
      borderColor: 'rgb(255, 159, 64)',
      borderWidth: 1,
      borderDash: [2, 2],
      pointRadius: 0,
      tension: 0
    },
    {
      label: '-2SD',
      data: ${canvasId}_twoSDMinus,
      borderColor: 'rgb(255, 159, 64)',
      borderWidth: 1,
      borderDash: [2, 2],
      pointRadius: 0,
      tension: 0
    }
  );

  // 添加±3SD线
  datasets.push(
    {
      label: '+3SD',
      data: ${canvasId}_threeSDPlus,
      borderColor: 'rgb(255, 99, 132)',
      borderWidth: 1,
      borderDash: [4, 4],
      pointRadius: 0,
      tension: 0
    },
    {
      label: '-3SD',
      data: ${canvasId}_threeSDMinus,
      borderColor: 'rgb(255, 99, 132)',
      borderWidth: 1,
      borderDash: [4, 4],
      pointRadius: 0,
      tension: 0
    }
  );
  ` : ''}

  ${targets ? targets.map((t, i) => `
  // 添加目标线
  datasets.push({
    label: ${canvasId}_targetLabel${i},
    data: ${canvasId}_targetLine${i},
    borderColor: 'rgb(75, 192, 192)',
    borderWidth: 2,
    borderDash: [1, 1],
    pointRadius: 0,
    tension: 0
  });
  `).join('') : ''}

  new Chart(ctx, {
    type: 'line',
    data: {
      labels: ${canvasId}_labels,
      datasets: datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: {
            usePointStyle: true,
            boxWidth: 8
          }
        },
        title: {
          display: true,
          text: '${title}'
        },
        tooltip: {
          callbacks: {
            title: function(context) {
              return context[0].label;
            },
            label: function(context) {
              let label = context.dataset.label || '';
              if (label) {
                label += ': ';
              }
              if (context.parsed.y !== null) {
                label += context.parsed.y.toFixed(3);
              }
              return label;
            }
          }
        }
      },
      scales: {
        x: {
          title: {
            display: true,
            text: '运行编号'
          },
          grid: {
            display: false
          }
        },
        y: {
          title: {
            display: true,
            text: '质控值'
          },
          grid: {
            color: 'rgba(0, 0, 0, 0.1)'
          },
          suggestedMin: ${mean - threeSD * 1.5},
          suggestedMax: ${mean + threeSD * 1.5}
        }
      },
      interaction: {
        intersect: false,
        mode: 'index'
      }
    }
  });
}

// 页面加载完成后创建图表
if (typeof window !== 'undefined') {
  window.addEventListener('load', function() {
    if (document.getElementById('${canvasId}')) {
      create${canvasId}();
    }
  });
}
`;

  return { html, script };
}

/**
 * 生成多个 channels 的质控图
 */
export function generateMultiChannelCharts(
  channels: Array<{ name: string; data: QCDataPoint[]; mean: number; sd: number }>,
  title: string = '质控图'
): { html: string; scripts: string[] } {
  const htmlParts: string[] = [];
  const scripts: string[] = [];
  let channelIndex = 0;

  channels.forEach(channel => {
    const chartId = `qcChart_${channelIndex}`;
    const { html, script } = generateChartConfig({
      canvasId: chartId,
      title: `${channel.name} - 质控图`,
      testData: channel.data,
      mean: channel.mean,
      sd: channel.sd,
      showWestgardLines: true
    });

    htmlParts.push(`<div style="margin-bottom: 20px;">${html}</div>`);
    scripts.push(script);
    channelIndex++;
  });

  return {
    html: htmlParts.join('\n'),
    scripts
  };
}

/**
 * 从 API 响应数据生成图表配置
 */
export function generateChartFromApiResponse(
  data: any,
  title: string = '质控图'
): { html: string; script: string } {
  const testData: QCDataPoint[] = (data.data || []).map((item: any, index: number) => ({
    run: item.run || index + 1,
    value: item.value,
    date: item.date,
    time: item.time
  }));

  const mean = data.mean || 0;
  const sd = data.sd || 0;

  // 解析 violations
  const violations: RuleViolation[] = [];
  if (data.westgard && Array.isArray(data.westgard.results)) {
    data.westgard.results.forEach((result: any, index: number) => {
      if (result.violation) {
        violations.push({
          runIndex: index,
          value: testData[index]?.value || 0,
          rule: result.rule,
          message: result.message || `违反 ${result.rule} 规则`
        });
      }
    });
  }

  return generateChartConfig({
    canvasId: 'qcChart',
    title,
    testData,
    mean,
    sd,
    violations,
    showWestgardLines: true
  });
}
