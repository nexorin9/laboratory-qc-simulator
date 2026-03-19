/**
 * Laboratory QC Simulator - Front-end Application
 * 实现质控数据生成、Westgard 规则检测、数据展示等功能
 */

// ==================== Constants ====================

const API_BASE_URL = '/api';
const WESTGARD_RULES = [
  { code: '1_2s', name: '1_2s - 单值误差', severity: 'warning', description: '单个控制值超过均值±2SD' },
  { code: '1_3s', name: '1_3s - 单值失控', severity: 'error', description: '单个控制值超过均值±3SD' },
  { code: '2_2s', name: '2_2s - 连续2次超2SD', severity: 'error', description: '连续2次同侧超过±2SD' },
  { code: 'R_4s', name: 'R_4s - 同批2值超4SD', severity: 'error', description: '同批次内2值差值超过±4SD' },
  { code: '4_1s', name: '4_1s - 连续4次超1SD', severity: 'error', description: '连续4次同侧超过±1SD' },
  { code: '10_x', name: '10_x - 连续10次同侧', severity: 'error', description: '连续10次同侧' },
];

// Chart 模板（使用 CDN 方式）
const CHART_SCRIPT_TEMPLATE = `
// 质控图数据
const qc_labels = ${JSON.stringify([])};
const qc_data = ${JSON.stringify([])};
const qc_pointColors = ${JSON.stringify([])};

// 控制限线数据
const qc_centerLine = ${JSON.stringify([])};
const qc_twoSDPlus = ${JSON.stringify([])};
const qc_twoSDMinus = ${JSON.stringify([])};
const qc_threeSDPlus = ${JSON.stringify([])};
const qc_threeSDMinus = ${JSON.stringify([])};

// 创建质控图
function createQcChart() {
  // 移除已存在的图表
  const existingCanvas = document.getElementById('qcCanvas');
  if (existingCanvas) {
    existingCanvas.remove();
  }

  // 创建新的 canvas
  const chartContainer = document.getElementById('chartContainer');
  if (!chartContainer) return;

  chartContainer.innerHTML = '';
  const canvas = document.createElement('canvas');
  canvas.id = 'qcCanvas';
  canvas.style.width = '100%';
  canvas.style.height = '400px';
  chartContainer.appendChild(canvas);

  const ctx = canvas.getContext('2d');

  // 准备数据集
  const datasets = [
    {
      label: '质控值',
      data: qc_data,
      borderColor: 'rgb(54, 162, 235)',
      backgroundColor: qc_pointColors,
      pointRadius: 5,
      pointHoverRadius: 7,
      borderWidth: 1,
      tension: 0.3,
      fill: false
    },
    {
      label: '均值',
      data: qc_centerLine,
      borderColor: 'rgb(0, 0, 0)',
      borderWidth: 2,
      borderDash: [5, 5],
      pointRadius: 0,
      tension: 0
    },
    {
      label: '+2SD',
      data: qc_twoSDPlus,
      borderColor: 'rgb(255, 159, 64)',
      borderWidth: 1,
      borderDash: [2, 2],
      pointRadius: 0,
      tension: 0
    },
    {
      label: '-2SD',
      data: qc_twoSDMinus,
      borderColor: 'rgb(255, 159, 64)',
      borderWidth: 1,
      borderDash: [2, 2],
      pointRadius: 0,
      tension: 0
    },
    {
      label: '+3SD',
      data: qc_threeSDPlus,
      borderColor: 'rgb(255, 99, 132)',
      borderWidth: 1,
      borderDash: [4, 4],
      pointRadius: 0,
      tension: 0
    },
    {
      label: '-3SD',
      data: qc_threeSDMinus,
      borderColor: 'rgb(255, 99, 132)',
      borderWidth: 1,
      borderDash: [4, 4],
      pointRadius: 0,
      tension: 0
    }
  ];

  new Chart(ctx, {
    type: 'line',
    data: {
      labels: qc_labels,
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
          text: 'Levey-Jennings 质控图'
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
          }
        }
      },
      interaction: {
        intersect: false,
        mode: 'index'
      }
    }
  });
}
`;

// ==================== DOM Elements ====================

const elements = {
  // Form elements
  analyzer: document.getElementById('analyzer'),
  test: document.getElementById('test'),
  targetValue: document.getElementById('targetValue'),
  sd: document.getElementById('sd'),
  runSize: document.getElementById('runSize'),
  distribution: document.getElementById('distribution'),
  generateBtn: document.getElementById('generateBtn'),

  // Variation elements
  variationSelect: document.getElementById('variationSelect'),
  variationParams: document.getElementById('variationParams'),
  variationAmplitude: document.getElementById('variationAmplitude'),
  variationStartPoint: document.getElementById('variationStartPoint'),
  applyVariationBtn: document.getElementById('applyVariationBtn'),

  // Action buttons
  analyzeTemplateBtn: document.getElementById('analyzeTemplateBtn'),
  detectRulesBtn: document.getElementById('detectRulesBtn'),
  showConfigBtn: document.getElementById('showConfigBtn'),
  exportCsvBtn: document.getElementById('exportCsvBtn'),
  exportExcelBtn: document.getElementById('exportExcelBtn'),

  // Statistics
  runNumber: document.getElementById('runNumber'),
  meanValue: document.getElementById('meanValue'),
  sdValue: document.getElementById('sdValue'),
  cvValue: document.getElementById('cvValue'),
  minValue: document.getElementById('minValue'),
  maxValue: document.getElementById('maxValue'),

  // Table
  dataBody: document.getElementById('dataBody'),

  // Rules
  finalStatus: document.getElementById('finalStatus'),
  statusValue: document.getElementById('statusValue'),
  violationCount: document.getElementById('violationCount'),
  rulesList: document.getElementById('rulesList'),

  // Control limits
  chartMean: document.getElementById('chartMean'),
  chart1SD: document.getElementById('chart1SD'),
  chart2SD: document.getElementById('chart2SD'),
  chart3SD: document.getElementById('chart3SD'),

  // UI elements
  loadingOverlay: document.getElementById('loadingOverlay'),
  errorToast: document.getElementById('errorToast'),
  successToast: document.getElementById('successToast'),
};

// ==================== State ====================

let currentState = {
  data: null,
  controlLimits: null,
};

// ==================== Utility Functions ====================

/**
 * 显示加载状态
 */
function showLoading() {
  elements.loadingOverlay.classList.remove('hidden');
}

/**
 * 隐藏加载状态
 */
function hideLoading() {
  elements.loadingOverlay.classList.add('hidden');
}

/**
 * 显示错误提示
 */
function showError(message) {
  const toast = elements.errorToast;
  toast.querySelector('.toast-message').textContent = message;
  toast.classList.remove('hidden');

  // 3秒后自动隐藏
  setTimeout(() => {
    toast.classList.add('hidden');
  }, 3000);
}

/**
 * 显示成功提示
 */
function showSuccess(message) {
  const toast = elements.successToast;
  toast.querySelector('.toast-message').textContent = message;
  toast.classList.remove('hidden');

  // 3秒后自动隐藏
  setTimeout(() => {
    toast.classList.add('hidden');
  }, 3000);
}

/**
 * 格式化数字
 */
function formatNumber(value, decimals = 2) {
  return parseFloat(value.toFixed(decimals));
}

/**
 * 获取状态样式类
 */
function getStatusClass(status) {
  switch (status) {
    case 'in_control':
      return 'status-in-control';
    case 'warning':
      return 'status-warning';
    case 'out_of_control':
      return 'status-out-of-control';
    default:
      return 'status-neutral';
  }
}

/**
 * 获取规则状态样式类
 */
function getRuleStatusClass(passed) {
  return passed ? 'passed' : 'violated';
}

// ==================== API Functions ====================

/**
 * 生成质控数据
 */
async function generateQCData() {
  showLoading();

  try {
    const payload = {
      analyzer: elements.analyzer.value,
      test: elements.test.value,
      targetValue: elements.targetValue.value ? parseFloat(elements.targetValue.value) : undefined,
      sd: elements.sd.value ? parseFloat(elements.sd.value) : undefined,
      runSize: parseInt(elements.runSize.value) || 20,
      distribution: elements.distribution.value,
    };

    // 添加变异配置
    const variationType = elements.variationSelect.value;
    if (variationType) {
      payload.variations = [
        {
          type: variationType,
          parameters: {
            amplitude: elements.variationAmplitude.value ? parseFloat(elements.variationAmplitude.value) : 1,
            startPoint: elements.variationStartPoint.value ? parseInt(elements.variationStartPoint.value) : 5,
          },
        },
      ];
    }

    const response = await fetch(`${API_BASE_URL}/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || '生成数据失败');
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(result.error || '生成数据失败');
    }

    // 存储数据
    currentState.data = result.data[0];
    currentState.controlLimits = {
      mean: payload.targetValue || 100,
      sd: payload.sd || 5,
    };

    // 更新界面
    updateDataDisplay(result.data[0], payload);
    showSuccess('数据生成成功');

  } catch (error) {
    showError(error.message || '生成数据失败');
  } finally {
    hideLoading();
  }
}

/**
 * 检测 Westgard 规则
 */
async function detectWestgardRules() {
  if (!currentState.data) {
    showError('请先生成质控数据');
    return;
  }

  showLoading();

  try {
    const mean = currentState.data.mean;
    const sd = currentState.data.sd;

    const payload = {
      data: currentState.data.values,
      mean,
      sd,
    };

    const response = await fetch(`${API_BASE_URL}/detect`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || '检测失败');
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(result.error || '检测失败');
    }

    // 显示结果
    displayWestgardResult(result);
    showSuccess('Westgard 规则检测完成');

    // 创建质控图
    createQcChart(currentState.data.values, result.rules.filter(r => !r.passed).flatMap(r => r.violations || []).map((v: any) => {
      // 解析违规点字符串为索引
      const runs = v.split(',').map((s: string) => parseInt(s.trim()) - 1);
      return { runIndex: runs[0] }; // 只需要第一个违规点索引用于标记颜色
    }), mean, sd);

  } catch (error) {
    showError(error.message || 'Westgard 规则检测失败');
  } finally {
    hideLoading();
  }
}

/**
 * 分析模板
 */
async function analyzeTemplate() {
  showLoading();

  try {
    const payload = {
      analyzer: elements.analyzer.value,
      test: elements.test.value,
    };

    const response = await fetch(`${API_BASE_URL}/templates/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error('获取模板失败');
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error(result.error || '获取模板失败');
    }

    // 填充默认值
    const template = result.template;
    if (template.controlLevels && template.controlLevels.level2) {
      elements.targetValue.value = template.controlLevels.level2.target;
      elements.sd.value = template.controlLevels.level2.sd;
    }

    showSuccess('模板加载成功');

  } catch (error) {
    showError(error.message || '获取模板失败');
  } finally {
    hideLoading();
  }
}

/**
 * 导出 CSV
 */
function exportCSV() {
  if (!currentState.data) {
    showError('没有可导出的数据');
    return;
  }

  const rows = [
    ['运行序号', '控制值', '序号'],
    ...currentState.data.values.map((value, index) => [
      1,
      value,
      index + 1,
    ]),
  ];

  const csvContent = rows.map(row => row.join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `qc_data_${elements.test.value}_${new Date().getTime()}.csv`;
  link.click();

  showSuccess('CSV 导出成功');
}

/**
 * 导出 Excel
 */
async function exportExcel() {
  if (!currentState.data) {
    showError('没有可导出的数据');
    return;
  }

  // 使用 browser-based Excel library
  try {
    // 动态导入 ExcelJS
    const { default: ExcelJS } = await import('https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js');

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('质控数据');

    // 添加表头
    worksheet.columns = [
      { header: '运行序号', key: 'runNumber', width: 15 },
      { header: '控制值', key: 'value', width: 20 },
      { header: '序号', key: 'sequence', width: 10 },
    ];

    // 添加数据
    currentState.data.values.forEach((value, index) => {
      worksheet.addRow({
        runNumber: 1,
        value: value,
        sequence: index + 1,
      });
    });

    // 设置样式
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true };

    // 生成并下载文件
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `qc_data_${elements.test.value}_${new Date().getTime()}.xlsx`;
    link.click();

    showSuccess('Excel 导出成功');

  } catch (error) {
    showError('Excel 导出失败: ' + error.message);
  }
}

// ==================== Display Functions ====================

/**
 * 更新数据显示
 */
function updateDataDisplay(data, config) {
  const values = data.values;
  const stats = data;

  // 更新统计信息
  elements.runNumber.textContent = config.runSize;
  elements.meanValue.textContent = formatNumber(stats.mean);
  elements.sdValue.textContent = formatNumber(stats.sd);
  elements.cvValue.textContent = formatNumber(stats.cv) + '%';
  elements.minValue.textContent = formatNumber(Math.min(...values));
  elements.maxValue.textContent = formatNumber(Math.max(...values));

  // 更新控制限图表
  elements.chartMean.textContent = formatNumber(stats.mean);
  elements.chart1SD.textContent = `±${formatNumber(stats.sd)}`;
  elements.chart2SD.textContent = `±${formatNumber(stats.sd * 2)}`;
  elements.chart3SD.textContent = `±${formatNumber(stats.sd * 3)}`;

  // 填充数据表
  const tableBody = elements.dataBody;
  tableBody.innerHTML = '';

  values.forEach((value, index) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${index + 1}</td>
      <td>${index + 1}</td>
      <td>${formatNumber(value)}</td>
      <td class="status-ok">正常</td>
    `;
    tableBody.appendChild(row);
  });

  // 调整表格列宽
  const table = elements.dataBody.parentElement.parentElement;
  if (table.querySelector('colgroup')) {
    table.querySelector('colgroup').style.display = 'none';
  }
}

/**
 * 显示 Westgard 规则检测结果
 */
function displayWestgardResult(result) {
  // 更新整体状态
  elements.statusValue.textContent = result.status;
  elements.statusValue.className = `status-value ${getStatusClass(result.status)}`;
  elements.violationCount.textContent = result.violationCount;

  // 更新控制限信息
  elements.chartMean.textContent = formatNumber(result.controlLimits.mean);
  elements.chart1SD.textContent = `[${formatNumber(result.controlLimits.limits.oneSD[0])}, ${formatNumber(result.controlLimits.limits.oneSD[1])}]`;
  elements.chart2SD.textContent = `[${formatNumber(result.controlLimits.limits.twoSD[0])}, ${formatNumber(result.controlLimits.limits.twoSD[1])}]`;
  elements.chart3SD.textContent = `[${formatNumber(result.controlLimits.limits.threeSD[0])}, ${formatNumber(result.controlLimits.limits.threeSD[1])}]`;

  // 生成规则列表
  const rulesContainer = elements.rulesList;
  rulesContainer.innerHTML = '';

  if (result.rules.length === 0) {
    rulesContainer.innerHTML = '<p class="rules-placeholder">未检测到任何规则</p>';
    return;
  }

  result.rules.forEach(rule => {
    const ruleInfo = WESTGARD_RULES.find(r => r.code === rule.rule);
    const ruleName = ruleInfo ? ruleInfo.name : rule.rule;
    const passedClass = getRuleStatusClass(rule.passed);

    const ruleElement = document.createElement('div');
    ruleElement.className = `rule-item ${passedClass}`;
    ruleElement.innerHTML = `
      <div>
        <span class="rule-name">${ruleName}</span>
        <span class="rule-details">规则: ${rule.rule}</span>
      </div>
      <div class="rule-status">
        <span class="rule-result ${rule.passed ? 'status-ok' : 'status-danger'}">
          ${rule.passed ? '通过' : '违规'}
        </span>
        ${rule.violations.length > 0 ? `<span class="rule-details">违规点: ${rule.violations.join(', ')}</span>` : ''}
      </div>
    `;

    rulesContainer.appendChild(ruleElement);
  });
}

/**
 * 创建质控图（Levey-Jennings）
 */
function createQcChart(data, violations, mean, sd) {
  const chartContainer = document.getElementById('chartContainer');
  if (!chartContainer) return;

  const twoSD = sd * 2;
  const threeSD = sd * 3;

  // 准备数据
  const labels = data.map((_, i) => `Run ${i + 1}`);
  const values = data.map(v => parseFloat(v.toFixed(2)));

  // 确定点颜色（正常蓝色，±2SD橙色，±3SD红色或违规红色）
  const violationRuns = new Set(violations?.map(v => v.runIndex) || []);
  const pointColors = data.map((_, i) => {
    if (violationRuns.has(i)) return 'rgb(255, 99, 132)';
    const diff = data[i] - mean;
    if (Math.abs(diff) > threeSD) return 'rgb(255, 0, 0)';
    if (Math.abs(diff) > twoSD) return 'rgb(255, 159, 64)';
    return 'rgb(54, 162, 235)';
  });

  // 准备控制限线数据
  const centerLine = data.map(() => mean);
  const twoSDPlus = data.map(() => mean + twoSD);
  const twoSDMinus = data.map(() => mean - twoSD);
  const threeSDPlus = data.map(() => mean + threeSD);
  const threeSDMinus = data.map(() => mean - threeSD);

  // 移除已存在的图表
  const existingCanvas = document.getElementById('qcCanvas');
  if (existingCanvas) {
    existingCanvas.remove();
  }

  // 创建新的 canvas
  const canvas = document.createElement('canvas');
  canvas.id = 'qcCanvas';
  canvas.style.width = '100%';
  canvas.style.height = '400px';
  chartContainer.appendChild(canvas);

  const ctx = canvas.getContext('2d');

  // 准备数据集
  const datasets = [
    {
      label: '质控值',
      data: values,
      borderColor: 'rgb(54, 162, 235)',
      backgroundColor: pointColors,
      pointRadius: 5,
      pointHoverRadius: 7,
      borderWidth: 1,
      tension: 0.3,
      fill: false
    },
    {
      label: '均值',
      data: centerLine,
      borderColor: 'rgb(0, 0, 0)',
      borderWidth: 2,
      borderDash: [5, 5],
      pointRadius: 0,
      tension: 0
    },
    {
      label: '+2SD',
      data: twoSDPlus,
      borderColor: 'rgb(255, 159, 64)',
      borderWidth: 1,
      borderDash: [2, 2],
      pointRadius: 0,
      tension: 0
    },
    {
      label: '-2SD',
      data: twoSDMinus,
      borderColor: 'rgb(255, 159, 64)',
      borderWidth: 1,
      borderDash: [2, 2],
      pointRadius: 0,
      tension: 0
    },
    {
      label: '+3SD',
      data: threeSDPlus,
      borderColor: 'rgb(255, 99, 132)',
      borderWidth: 1,
      borderDash: [4, 4],
      pointRadius: 0,
      tension: 0
    },
    {
      label: '-3SD',
      data: threeSDMinus,
      borderColor: 'rgb(255, 99, 132)',
      borderWidth: 1,
      borderDash: [4, 4],
      pointRadius: 0,
      tension: 0
    }
  ];

  new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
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
          text: 'Levey-Jennings 质控图'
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
          suggestedMin: mean - threeSD * 1.5,
          suggestedMax: mean + threeSD * 1.5
        }
      },
      interaction: {
        intersect: false,
        mode: 'index'
      }
    }
  });
}

/**
 * 处理变异类型选择
 */
function handleVariationSelect() {
  const variationType = elements.variationSelect.value;

  if (variationType && variationType !== 'random') {
    elements.variationParams.classList.remove('hidden');
  } else {
    elements.variationParams.classList.add('hidden');
  }
}

// ==================== Event Listeners ====================

elements.generateBtn.addEventListener('click', generateQCData);
elements.detectRulesBtn.addEventListener('click', detectWestgardRules);
elements.analyzeTemplateBtn.addEventListener('click', analyzeTemplate);
elements.exportCsvBtn.addEventListener('click', exportCSV);
elements.exportExcelBtn.addEventListener('click', exportExcel);
elements.variationSelect.addEventListener('change', handleVariationSelect);

// 配置管理事件监听
elements.showConfigBtn.addEventListener('click', showConfigModal);

// 添加配置模态框关闭按钮的事件监听（在 DOMContentLoaded 之后）
document.addEventListener('DOMContentLoaded', () => {
  const closeBtns = document.querySelectorAll('[id^="closeConfig"]');
  closeBtns.forEach(btn => {
    btn.addEventListener('click', closeConfigModal);
  });

  document.getElementById('saveConfigBtn')?.addEventListener('click', saveConfig);
  document.getElementById('resetConfigBtn')?.addEventListener('click', resetConfig);
  document.getElementById('closeConfigActionBtn')?.addEventListener('click', closeConfigModal);

  // 页面加载完成后的初始化
  console.log('Laboratory QC Simulator loaded');

  // 初始化规则列表显示
  elements.rulesList.innerHTML = '<p class="rules-placeholder">点击"检测规则"按钮查看 Westgard 规则检测结果</p>';

  // 默认填充一些值
  elements.targetValue.value = 100;
  elements.sd.value = 5;
  elements.runSize.value = 20;

  // 加载配置
  loadConfigToForm();
});

// ========================================
// Configuration Management Functions
// ========================================

/**
 * 显示配置管理模态框
 */
function showConfigModal() {
  const modal = document.getElementById('configModal');
  if (modal) {
    modal.classList.remove('hidden');
    loadConfigToForm();
  }
}

/**
 * 关闭配置管理模态框
 */
function closeConfigModal() {
  const modal = document.getElementById('configModal');
  if (modal) {
    modal.classList.add('hidden');
  }
}

/**
 * 从服务器加载配置到表单
 */
async function loadConfigToForm() {
  try {
    const response = await fetch(`${API_BASE_URL}/config`);
    if (!response.ok) throw new Error('Failed to load config');

    const result = await response.json();
    if (!result.success) throw new Error(result.error || 'Failed to load config');

    const config = result.config;

    // 填充表单字段
    document.getElementById('configUsername').value = config.user?.username || '';
    document.getElementById('configLanguage').value = config.user?.language || 'zh-CN';
    document.getElementById('configDateFormat').value = config.user?.dateFormat || 'YYYY-MM-DD';

    document.getElementById('configDefaultAnalyzer').value = config.device?.defaultAnalyzer || 'Beckman AU5800';
    document.getElementById('configDefaultTest').value = config.device?.defaultTest || 'ALT';
    document.getElementById('configDefaultTarget').value = config.device?.defaultTarget || 100;
    document.getElementById('configDefaultSD').value = config.device?.defaultSD || 5;
    document.getElementById('configQualityLevel').value = config.device?.qualityLevel || 'medium';

    document.getElementById('configLLMEndpoint').value = config.llm?.endpoint || 'https://api.claude.ai/v1';
    document.getElementById('configLLMModel').value = config.llm?.model || 'claude-3-5-sonnet';
    document.getElementById('configAutoFillTemplate').checked = config.llm?.autoFillTemplate !== false;

    document.getElementById('configDefaultFormat').value = config.export?.defaultFormat || 'csv';
    document.getElementById('configIncludeStatistics').checked = config.export?.includeStatistics !== false;
    document.getElementById('configIncludeRules').checked = config.export?.includeRules !== false;

    document.getElementById('configThemeMode').value = config.theme?.mode || 'system';
    document.getElementById('configFontSize').value = config.theme?.fontSize || 'medium';
    document.getElementById('configPrimaryColor').value = config.theme?.primaryColor || '#3b82f6';

  } catch (error) {
    console.error('Failed to load config:', error);
    showError('加载配置失败: ' + error.message);
  }
}

/**
 * 保存配置到服务器
 */
async function saveConfig() {
  const statusDiv = document.getElementById('configStatus');
  const saveBtn = document.getElementById('saveConfigBtn');
  const resetBtn = document.getElementById('resetConfigBtn');

  // 显示保存状态
  if (statusDiv) statusDiv.classList.remove('hidden');
  if (saveBtn) saveBtn.disabled = true;
  if (resetBtn) resetBtn.disabled = true;

  try {
    // 收集表单数据
    const config = {
      user: {
        username: document.getElementById('configUsername')?.value || 'guest',
        language: document.getElementById('configLanguage')?.value || 'zh-CN',
        dateFormat: document.getElementById('configDateFormat')?.value || 'YYYY-MM-DD',
      },
      device: {
        defaultAnalyzer: document.getElementById('configDefaultAnalyzer')?.value || 'Beckman AU5800',
        defaultTest: document.getElementById('configDefaultTest')?.value || 'ALT',
        defaultTarget: parseFloat(document.getElementById('configDefaultTarget')?.value) || 100,
        defaultSD: parseFloat(document.getElementById('configDefaultSD')?.value) || 5,
        qualityLevel: document.getElementById('configQualityLevel')?.value || 'medium',
      },
      llm: {
        endpoint: document.getElementById('configLLMEndpoint')?.value || 'https://api.claude.ai/v1',
        model: document.getElementById('configLLMModel')?.value || 'claude-3-5-sonnet',
        autoFillTemplate: document.getElementById('configAutoFillTemplate')?.checked !== false,
      },
      export: {
        defaultFormat: document.getElementById('configDefaultFormat')?.value || 'csv',
        includeStatistics: document.getElementById('configIncludeStatistics')?.checked !== false,
        includeRules: document.getElementById('configIncludeRules')?.checked !== false,
      },
      theme: {
        mode: document.getElementById('configThemeMode')?.value || 'system',
        fontSize: document.getElementById('configFontSize')?.value || 'medium',
        primaryColor: document.getElementById('configPrimaryColor')?.value || '#3b82f6',
      },
    };

    const response = await fetch(`${API_BASE_URL}/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updates: config }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || '保存配置失败');
    }

    const result = await response.json();
    if (!result.success) throw new Error(result.error || '保存配置失败');

    showSuccess('配置已保存');
    closeConfigModal();

  } catch (error) {
    showError('保存配置失败: ' + error.message);
    if (statusDiv) {
      statusDiv.classList.add('error');
    }
  } finally {
    if (statusDiv) statusDiv.classList.remove('error');
    if (saveBtn) saveBtn.disabled = false;
    if (resetBtn) resetBtn.disabled = false;
  }
}

/**
 * 重置配置为默认值
 */
async function resetConfig() {
  const statusDiv = document.getElementById('configStatus');
  const saveBtn = document.getElementById('saveConfigBtn');
  const resetBtn = document.getElementById('resetConfigBtn');

  if (!confirm('确定要将所有配置重置为默认值吗？')) {
    return;
  }

  // 显示状态
  if (statusDiv) statusDiv.classList.remove('hidden');
  if (saveBtn) saveBtn.disabled = true;
  if (resetBtn) resetBtn.disabled = true;

  try {
    const response = await fetch(`${API_BASE_URL}/config/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || '重置配置失败');
    }

    const result = await response.json();
    if (!result.success) throw new Error(result.error || '重置配置失败');

    showSuccess('配置已重置为默认值');
    loadConfigToForm();

  } catch (error) {
    showError('重置配置失败: ' + error.message);
  } finally {
    if (saveBtn) saveBtn.disabled = false;
    if (resetBtn) resetBtn.disabled = false;
  }
}

// 导出函数供测试使用
export {
  generateQCData,
  detectWestgardRules,
  analyzeTemplate,
  exportCSV,
  exportExcel,
  createQcChart,
  showConfigModal,
  closeConfigModal,
  saveConfig,
  resetConfig,
  loadConfigToForm,
};
