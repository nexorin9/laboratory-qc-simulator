/**
 * Export Utility - CSV/Excel 导出工具
 *
 * 支持将质控数据导出为 CSV 和 Excel 格式
 */

import * as ExcelJS from 'exceljs';

/**
 * 质控数据点接口
 */
export interface QCDataPoint {
  runNumber: number;
  value: number;
  timestamp?: number;
  positionInRun?: number;
}

/**
 * 质控数据集接口
 */
export interface QCDataSet {
  config: {
    targetValue: number;
    sd?: number;
    cv?: number;
    distribution?: string;
    runSize?: number;
  };
  data: QCDataPoint[];
  statistics: {
    mean: number;
    sd: number;
    min: number;
    max: number;
    count: number;
  };
}

/**
 * 导出数据集（单个 run）
 */
export interface ExportDataset {
  runNumber: number;
  values: number[];
  mean: number;
  sd: number;
  cv: number;
}

/**
 * CSV 导出配置
 */
export interface CSVExportOptions {
  includeHeader?: boolean;
  includeStatistics?: boolean;
  delimiter?: string;
  decimalSeparator?: string;
}

/**
 * Excel 导出配置
 */
export interface ExcelExportOptions {
  sheetName?: string;
  includeStatistics?: boolean;
  includeCharts?: boolean;
}

// ==================== CSV 导出 ====================

/**
 * 将质控数据集转换为 CSV 格式字符串
 * @param datasets 质控数据集数组
 * @param options 导出选项
 * @returns CSV 格式字符串
 */
export function exportToCSV(
  datasets: QCDataSet[],
  options: CSVExportOptions = {}
): string {
  const {
    includeHeader = true,
    includeStatistics = true,
    delimiter = ',',
    decimalSeparator = '.',
  } = options;

  const rows: string[] = [];
  const decimalReplace = (num: number) =>
    decimalSeparator === '.' ? num.toString() : num.toString().replace('.', decimalSeparator);

  // 表头
  if (includeHeader) {
    rows.push(['Run', 'Value', 'Mean', 'SD', 'CV%'].join(delimiter));
  }

  // 数据行
  datasets.forEach((dataset, datasetIndex) => {
    const mean = dataset.statistics.mean;
    const sd = dataset.statistics.sd;

    dataset.data.forEach((point) => {
      const cv = sd > 0 ? (point.value - mean) / mean * 100 : 0;
      rows.push([
        point.runNumber.toString(),
        decimalReplace(point.value),
        decimalReplace(mean),
        decimalReplace(sd),
        decimalReplace(cv),
      ].join(delimiter));
    });
  });

  // 统计信息
  if (includeStatistics) {
    rows.push(''); // 空行分隔
    rows.push('Statistics,Mean,SD,Min,Max,Count');

    datasets.forEach((dataset, index) => {
      const stats = dataset.statistics;
      rows.push([
        `Dataset ${index + 1}`,
        decimalReplace(stats.mean),
        decimalReplace(stats.sd),
        decimalReplace(stats.min),
        decimalReplace(stats.max),
        stats.count.toString(),
      ].join(delimiter));
    });
  }

  return rows.join('\n');
}

/**
 * 将导出数据集转换为 CSV 格式字符串（用于 Web API 响应）
 * @param datasets 导出数据集数组
 * @param options 导出选项
 * @returns CSV 格式字符串
 */
export function exportApiDataToCSV(
  datasets: ExportDataset[],
  options: CSVExportOptions = {}
): string {
  const {
    includeHeader = true,
    includeStatistics = true,
    delimiter = ',',
    decimalSeparator = '.',
  } = options;

  const rows: string[] = [];
  const decimalReplace = (num: number) =>
    decimalSeparator === '.' ? num.toString() : num.toString().replace('.', decimalSeparator);

  // 表头
  if (includeHeader) {
    rows.push(['Run', 'Value', 'Mean', 'SD', 'CV%'].join(delimiter));
  }

  // 数据行
  datasets.forEach((dataset, datasetIndex) => {
    dataset.values.forEach((value, index) => {
      const cv = dataset.sd > 0 ? (value - dataset.mean) / dataset.mean * 100 : 0;
      rows.push([
        (index + 1).toString(),
        decimalReplace(value),
        decimalReplace(dataset.mean),
        decimalReplace(dataset.sd),
        decimalReplace(cv),
      ].join(delimiter));
    });
  });

  // 统计信息
  if (includeStatistics) {
    rows.push('');
    rows.push('Statistics,Mean,SD,Min,Max,Count');

    datasets.forEach((dataset, index) => {
      const min = Math.min(...dataset.values);
      const max = Math.max(...dataset.values);
      rows.push([
        `Dataset ${index + 1}`,
        decimalReplace(dataset.mean),
        decimalReplace(dataset.sd),
        decimalReplace(min),
        decimalReplace(max),
        dataset.values.length.toString(),
      ].join(delimiter));
    });
  }

  return rows.join('\n');
}

/**
 * 将质控数据写入 CSV 文件
 * @param filename 文件名
 * @param datasets 质控数据集数组
 * @param options 导出选项
 * @returns Promise<void>
 */
export async function writeCSV(
  filename: string,
  datasets: QCDataSet[],
  options: CSVExportOptions = {}
): Promise<void> {
  const csvContent = exportToCSV(datasets, options);

  // 这是一个模拟实现，实际文件写入需要在 Node.js 环境
  // 这里返回内容供调用者处理
  // 调试日志已移除
}

// ==================== Excel 导出 ====================

/**
 * Excel 单元格样式（基于 ExcelJS v4.x）
 */
interface CellStyle {
  font?: { bold?: boolean; color?: { argb?: string } };
  fill?: { type: 'pattern'; pattern: 'solid'; fgColor: { argb: string } };
  alignment?: { horizontal?: 'center' | 'left' | 'right' };
}

/**
 * 将质控数据集导出为 Excel 工作簿
 * @param datasets 质控数据集数组
 * @param options 导出选项
 * @returns ExcelJS.Workbook
 */
export function exportToExcel(
  datasets: QCDataSet[],
  options: ExcelExportOptions = {}
): ExcelJS.Workbook {
  const { sheetName = 'QC Data', includeStatistics = true } = options;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Laboratory QC Simulator';
  workbook.created = new Date();
  workbook.modified = new Date();

  const worksheet = workbook.addWorksheet(sheetName);

  // 样式定义
  const headerStyle: CellStyle = {
    font: { bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F81BD' } },
    alignment: { horizontal: 'center' },
  };

  const statStyle: CellStyle = {
    font: { bold: true },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } },
  };

  // 写入表头
  const headerRow = worksheet.addRow(['Run', 'Value', 'Mean', 'SD', 'CV%', 'Baseline', 'Warning', 'Critical']);
  headerRow.eachCell((cell) => {
    (cell as any).style = headerStyle;
  });

  // 设置列宽
  worksheet.columns = [
    { header: 'Run', key: 'runNumber', width: 8 },
    { header: 'Value', key: 'value', width: 12 },
    { header: 'Mean', key: 'mean', width: 10 },
    { header: 'SD', key: 'sd', width: 10 },
    { header: 'CV%', key: 'cv', width: 10 },
    { header: 'Baseline', key: 'baseline', width: 12 },
    { header: 'Warning(±2SD)', key: 'warning', width: 15 },
    { header: 'Critical(±3SD)', key: 'critical', width: 15 },
  ];

  // 写入数据
  datasets.forEach((dataset, datasetIndex) => {
    const mean = dataset.statistics.mean;
    const sd = dataset.statistics.sd;
    const baseline = mean;
    const warningLow = mean - 2 * sd;
    const warningHigh = mean + 2 * sd;
    const criticalLow = mean - 3 * sd;
    const criticalHigh = mean + 3 * sd;

    dataset.data.forEach((point) => {
      const cv = sd > 0 ? (point.value - mean) / mean * 100 : 0;

      // 判断是否超出控制限
      let isWarning = false;
      let isCritical = false;

      if (point.value < criticalLow || point.value > criticalHigh) {
        isCritical = true;
      } else if (point.value < warningLow || point.value > warningHigh) {
        isWarning = true;
      }

      const row = worksheet.addRow([
        point.runNumber,
        point.value,
        mean,
        sd,
        cv,
        baseline,
        isWarning ? 'Warning' : '',
        isCritical ? 'Critical' : '',
      ]);

      // 高亮警告和临界值
      if (isCritical) {
        (row.getCell(2) as any).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFC7CE' } };
        (row.getCell(2) as any).font = { color: { argb: 'FF9C0006' } };
      } else if (isWarning) {
        (row.getCell(2) as any).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF69' } };
        (row.getCell(2) as any).font = { color: { argb: 'FF9C6500' } };
      }
    });

    // 数据集之间的空行
    worksheet.addRow([]);
  });

  // 统计信息表
  if (includeStatistics) {
    const statsRow = worksheet.addRow(['STATISTICS']);
    statsRow.eachCell((cell) => {
      (cell as any).style = statStyle;
    });

    const statsHeader = worksheet.addRow(['Dataset', 'Mean', 'SD', 'Min', 'Max', 'Count', 'CV%']);
    statsHeader.eachCell((cell) => {
      (cell as any).style = statStyle;
    });

    datasets.forEach((dataset, index) => {
      const stats = dataset.statistics;
      const cv = stats.mean > 0 ? (stats.sd / stats.mean) * 100 : 0;

      const row = worksheet.addRow([
        `Dataset ${index + 1}`,
        stats.mean,
        stats.sd,
        stats.min,
        stats.max,
        stats.count,
        cv,
      ]);

      row.eachCell((cell) => {
        (cell as any).style = statStyle;
      });
    });
  }

  return workbook;
}

/**
 * 将导出数据集导出为 Excel 工作簿（用于 Web API 响应）
 * @param datasets 导出数据集数组
 * @param options 导出选项
 * @returns ExcelJS.Workbook
 */
export function exportApiDataToExcel(
  datasets: ExportDataset[],
  options: ExcelExportOptions = {}
): ExcelJS.Workbook {
  const { sheetName = 'QC Data', includeStatistics = true } = options;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Laboratory QC Simulator';
  workbook.created = new Date();
  workbook.modified = new Date();

  const worksheet = workbook.addWorksheet(sheetName);

  // 样式定义
  const headerStyle: CellStyle = {
    font: { bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F81BD' } },
    alignment: { horizontal: 'center' },
  };

  const statStyle: CellStyle = {
    font: { bold: true },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } },
  };

  // 写入表头
  const headerRow = worksheet.addRow(['Run', 'Value', 'Mean', 'SD', 'CV%', 'Baseline', 'Warning', 'Critical']);
  headerRow.eachCell((cell) => {
    (cell as any).style = headerStyle;
  });

  // 设置列宽
  worksheet.columns = [
    { header: 'Run', key: 'runNumber', width: 8 },
    { header: 'Value', key: 'value', width: 12 },
    { header: 'Mean', key: 'mean', width: 10 },
    { header: 'SD', key: 'sd', width: 10 },
    { header: 'CV%', key: 'cv', width: 10 },
    { header: 'Baseline', key: 'baseline', width: 12 },
    { header: 'Warning(±2SD)', key: 'warning', width: 15 },
    { header: 'Critical(±3SD)', key: 'critical', width: 15 },
  ];

  // 写入数据
  datasets.forEach((dataset, datasetIndex) => {
    const mean = dataset.mean;
    const sd = dataset.sd;
    const baseline = mean;
    const warningLow = mean - 2 * sd;
    const warningHigh = mean + 2 * sd;
    const criticalLow = mean - 3 * sd;
    const criticalHigh = mean + 3 * sd;

    dataset.values.forEach((value, index) => {
      const cv = sd > 0 ? (value - mean) / mean * 100 : 0;

      // 判断是否超出控制限
      let isWarning = false;
      let isCritical = false;

      if (value < criticalLow || value > criticalHigh) {
        isCritical = true;
      } else if (value < warningLow || value > warningHigh) {
        isWarning = true;
      }

      const row = worksheet.addRow([
        index + 1,
        value,
        mean,
        sd,
        cv,
        baseline,
        isWarning ? 'Warning' : '',
        isCritical ? 'Critical' : '',
      ]);

      // 高亮警告和临界值
      if (isCritical) {
        (row.getCell(2) as any).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFC7CE' } };
        (row.getCell(2) as any).font = { color: { argb: 'FF9C0006' } };
      } else if (isWarning) {
        (row.getCell(2) as any).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF69' } };
        (row.getCell(2) as any).font = { color: { argb: 'FF9C6500' } };
      }
    });

    // 数据集之间的空行
    worksheet.addRow([]);
  });

  // 统计信息表
  if (includeStatistics) {
    const statsRow = worksheet.addRow(['STATISTICS']);
    statsRow.eachCell((cell) => {
      (cell as any).style = statStyle;
    });

    const statsHeader = worksheet.addRow(['Dataset', 'Mean', 'SD', 'Min', 'Max', 'Count', 'CV%']);
    statsHeader.eachCell((cell) => {
      (cell as any).style = statStyle;
    });

    datasets.forEach((dataset, index) => {
      const min = Math.min(...dataset.values);
      const max = Math.max(...dataset.values);
      const cv = dataset.mean > 0 ? (dataset.sd / dataset.mean) * 100 : 0;

      const row = worksheet.addRow([
        `Dataset ${index + 1}`,
        dataset.mean,
        dataset.sd,
        min,
        max,
        dataset.values.length,
        cv,
      ]);

      row.eachCell((cell) => {
        (cell as any).style = statStyle;
      });
    });
  }

  return workbook;
}

// ==================== 便捷函数 ====================

/**
 * 将质控数据集转换为 JSON 格式（用于其他导出格式）
 * @param datasets 质控数据集数组
 * @returns JSON 格式数据
 */
export function exportToJSON(datasets: QCDataSet[]): any {
  return {
    metadata: {
      generatedAt: new Date().toISOString(),
      datasetCount: datasets.length,
    },
    datasets: datasets.map((dataset) => ({
      config: dataset.config,
      statistics: dataset.statistics,
      data: dataset.data,
    })),
  };
}

/**
 * 将导出数据集转换为 JSON 格式（用于 Web API）
 * @param datasets 导出数据集数组
 * @returns JSON 格式数据
 */
export function exportApiDataToJSON(datasets: ExportDataset[]): any {
  return {
    metadata: {
      generatedAt: new Date().toISOString(),
      datasetCount: datasets.length,
    },
    datasets: datasets.map((dataset, index) => ({
      runNumber: index + 1,
      values: dataset.values,
      mean: dataset.mean,
      sd: dataset.sd,
      cv: dataset.cv,
    })),
  };
}
