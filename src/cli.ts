#!/usr/bin/env node
/**
 * Laboratory QC Simulator - CLI 工具
 *
 * 命令行接口，支持批量生成质控数据和规则检测
 *
 * 使用方法：
 *   node dist/cli.js generate --analyzer AU5800 --test ALT --count 20
 *   node dist/cli.js detect --data 100,102,98 --mean 100 --sd 2
 *   node dist/cli.js help
 */

import { parseArgs } from 'util';
import { writeFileSync } from 'fs';

/**
 * 质控数据点接口
 */
interface QCDataPoint {
  runNumber: number;
  value: number;
  timestamp?: number;
}

/**
 * 生成的质控数据集
 */
interface QCDataSet {
  config: {
    targetValue: number;
    sd: number;
    cv: number;
    runSize: number;
  };
  data: QCDataPoint[];
  statistics: {
    mean: number;
    sd: number;
    cv: number;
    min: number;
    max: number;
    count: number;
  };
}

/**
 * Westgard 规则类型
 */
enum WestgardRuleType {
  ONE_TWO_S = '1_2s',
  ONE_THREE_S = '1_3s',
  TWO_TWO_S = '2_2s',
  R_FOUR_S = 'R_4s',
  FOUR_ONE_S = '4_1s',
  TEN_X = '10_x',
}

/**
 * 规则检测结果
 */
interface RuleDetectionResult {
  rule: WestgardRuleType;
  passed: boolean;
  violations: number[];
  message: string;
}

/**
 * 整体质控状态
 */
interface QCStatus {
  status: 'in_control' | 'out_of_control' | 'warning';
  rules: { rule: WestgardRuleType; passed: boolean; violations: number[]; message: string }[];
  anyViolations: boolean;
  violationCount: number;
}

/**
 * 生成标准正态分布的随机数（Box-Muller 变换）
 */
function randomNormal(rng: () => number): number {
  let u1 = rng();
  const u2 = rng();

  // 避免 log(0)
  while (u1 === 0) {
    u1 = rng();
  }

  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return z;
}

/**
 * 简单随机数生成器（Mulberry32 算法）
 */
class SimpleRandom {
  private seed: number;

  constructor(seed?: number) {
    this.seed = (seed !== undefined ? seed : Date.now()) | 0;
  }

  public next(): number {
    let t = (this.seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public nextRange(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
}

/**
 * 生成质控数据
 */
function generateQCData(
  targetValue: number,
  sd: number,
  runSize: number,
  seed?: number
): QCDataSet {
  const rng = new SimpleRandom(seed);
  const data: QCDataPoint[] = [];
  const values: number[] = [];

  for (let i = 0; i < runSize; i++) {
    const z = randomNormal(() => rng.next());
    const value = targetValue + z * sd;
    values.push(value);

    data.push({
      runNumber: i + 1,
      value: value,
      timestamp: Date.now(),
    });
  }

  // 计算统计信息
  const count = values.length;
  const sum = values.reduce((acc, val) => acc + val, 0);
  const mean = sum / count;
  const squaredDiffs = values.map(val => (val - mean) ** 2);
  const variance = squaredDiffs.reduce((acc, val) => acc + val, 0) / count;
  const calculatedSD = Math.sqrt(variance);
  const min = Math.min(...values);
  const max = Math.max(...values);

  return {
    config: {
      targetValue,
      sd: calculatedSD,
      cv: calculatedSD > 0 ? (calculatedSD / mean) * 100 : 0,
      runSize,
    },
    data,
    statistics: {
      mean,
      sd: calculatedSD,
      min,
      max,
      count,
      cv: calculatedSD > 0 ? (calculatedSD / mean) * 100 : 0,
    },
  };
}

/**
 * 获取值在均值的哪一侧
 */
function getSide(value: number, mean: number): 'left' | 'right' | 'equal' {
  if (Math.abs(value - mean) < 1e-10) {return 'equal';}
  return value > mean ? 'right' : 'left';
}

/**
 * 检查单个 Westgard 规则
 */
function checkSingleRule(
  rule: WestgardRuleType,
  data: number[],
  mean: number,
  sd: number
): RuleDetectionResult {
  const violations: number[] = [];
  const twoSD = 2 * sd;
  const threeSD = 3 * sd;

  switch (rule) {
    case WestgardRuleType.ONE_TWO_S: {
      // 1_2s: 单个值超过均值±2SD
      for (let i = 0; i < data.length; i++) {
        const value = data[i];
        if (value < mean - twoSD || value > mean + twoSD) {
          violations.push(i);
        }
      }
      break;
    }

    case WestgardRuleType.ONE_THREE_S: {
      // 1_3s: 单个值超过均值±3SD
      for (let i = 0; i < data.length; i++) {
        const value = data[i];
        if (value < mean - threeSD || value > mean + threeSD) {
          violations.push(i);
        }
      }
      break;
    }

    case WestgardRuleType.TWO_TWO_S: {
      // 2_2s: 连续2次同侧超过±2SD
      for (let i = 1; i < data.length; i++) {
        const prevSide = getSide(data[i - 1], mean);
        const currSide = getSide(data[i], mean);
        const prevTwoSD = Math.abs(data[i - 1] - mean) >= twoSD;
        const currTwoSD = Math.abs(data[i] - mean) >= twoSD;

        if (prevSide === currSide && prevSide !== 'equal' && prevTwoSD && currTwoSD) {
          violations.push(i - 1, i);
        }
      }
      break;
    }

    case WestgardRuleType.R_FOUR_S: {
      // R_4s: 同一批次中，两个控制值差值超过±4SD
      for (let i = 1; i < data.length; i++) {
        const diff = Math.abs(data[i] - data[i - 1]);
        if (diff > 4 * sd) {
          violations.push(i - 1, i);
        }
      }
      break;
    }

    case WestgardRuleType.FOUR_ONE_S: {
      // 4_1s: 连续4次同侧超过±1SD
      for (let i = 3; i < data.length; i++) {
        const sides = [data[i - 3], data[i - 2], data[i - 1], data[i]].map(v => getSide(v, mean));
        const allSame = sides.every(s => s === sides[0]) && sides[0] !== 'equal';
        const allBeyondOneSD = sides.every(s => Math.abs(data[i - 3 + sides.indexOf(s)] - mean) >= sd);

        if (allSame && allBeyondOneSD) {
          for (let j = 0; j < 4; j++) {
            if (!violations.includes(i - 3 + j)) {violations.push(i - 3 + j);}
          }
        }
      }
      break;
    }

    case WestgardRuleType.TEN_X: {
      // 10_x: 连续10次同侧
      for (let i = 9; i < data.length; i++) {
        const sides = data.slice(i - 9, i + 1).map(v => getSide(v, mean));
        const allSame = sides.every(s => s === sides[0]) && sides[0] !== 'equal';

        if (allSame) {
          for (let j = 0; j < 10; j++) {
            if (!violations.includes(i - 9 + j)) {violations.push(i - 9 + j);}
          }
        }
      }
      break;
    }

    default:
      return {
        rule,
        passed: true,
        violations: [],
        message: `未知规则: ${rule}`,
      };
  }

  // 去重并排序
  const uniqueViolations = Array.from(new Set(violations)).sort((a, b) => a - b);

  return {
    rule,
    passed: uniqueViolations.length === 0,
    violations: uniqueViolations,
    message: uniqueViolations.length > 0
      ? `${rule}: 发现 ${uniqueViolations.length} 个违反点 (索引: ${uniqueViolations.join(', ')})`
      : `${rule}: 通过`,
  };
}

/**
 * 检查所有 Westgard 规则
 */
function checkAllRules(data: number[], mean: number, sd: number): QCStatus {
  const rules: { rule: WestgardRuleType; passed: boolean; violations: number[]; message: string }[] = [];

  const allRules = Object.values(WestgardRuleType) as WestgardRuleType[];

  for (const rule of allRules) {
    const result = checkSingleRule(rule, data, mean, sd);
    rules.push(result);
  }

  const anyViolations = rules.some(r => !r.passed);
  const violationCount = rules.reduce((count, r) => count + r.violations.length, 0);

  let status: QCStatus['status'] = 'in_control';
  if (anyViolations) {
    const highSeverityViolations = rules.filter(
      r => r.rule === WestgardRuleType.ONE_THREE_S || r.rule === WestgardRuleType.R_FOUR_S
    );
    if (highSeverityViolations.some(r => !r.passed)) {
      status = 'out_of_control';
    } else {
      status = 'warning';
    }
  }

  return {
    status,
    rules,
    anyViolations,
    violationCount,
  };
}

/**
 * 解析命令行参数
 */
interface CLIArgs {
  command?: string;
  analyzer?: string;
  test?: string;
  count?: number;
  target?: number;
  sd?: number;
  cv?: number;
  seed?: number;
  output?: string;
  format?: 'json' | 'csv';
  data?: string;
  help?: boolean;
  mean?: number;
}

function parseCommandline(): CLIArgs {
  const args = process.argv.slice(2);
  const result: CLIArgs = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '--help' || arg === '-h') {
      result.help = true;
      continue;
    }

    if (arg === '--analyzer' && args[i + 1]) {
      result.analyzer = args[++i];
      continue;
    }

    if (arg === '--test' && args[i + 1]) {
      result.test = args[++i];
      continue;
    }

    if (arg === '--count' && args[i + 1]) {
      result.count = parseInt(args[++i], 10);
      continue;
    }

    if (arg === '--target' && args[i + 1]) {
      result.target = parseFloat(args[++i]);
      continue;
    }

    if (arg === '--sd' && args[i + 1]) {
      result.sd = parseFloat(args[++i]);
      continue;
    }

    if (arg === '--cv' && args[i + 1]) {
      result.cv = parseFloat(args[++i]);
      continue;
    }

    if (arg === '--seed' && args[i + 1]) {
      result.seed = parseInt(args[++i], 10);
      continue;
    }

    if (arg === '--output' && args[i + 1]) {
      result.output = args[++i];
      continue;
    }

    if (arg === '--format' && args[i + 1]) {
      const fmt = args[++i];
      if (fmt === 'json' || fmt === 'csv') {
        result.format = fmt;
      }
      continue;
    }

    if (arg === '--data' && args[i + 1]) {
      result.data = args[++i];
      continue;
    }

    if (arg === '--mean' && args[i + 1]) {
      result.mean = parseFloat(args[++i]);
      continue;
    }

    // 位置参数（命令）
    if (!result.command && !arg.startsWith('-')) {
      result.command = arg;
      continue;
    }
  }

  return result;
}

/**
 * 显示帮助信息
 */
function showHelp(): void {
  console.log(`
Laboratory QC Simulator v1.0.0
检验质控模拟器 - 使用 LLM 生成符合监管标准的完美质控数据

用法：
  node dist/cli.js <command> [options]

命令：
  generate  生成质控数据
  detect    Westgard 规则检测
  help      显示帮助信息

generate 命令选项：
  --analyzer <name>   分析仪型号（默认: AU5800）
  --test <name>       检测项目（默认: ALT）
  --count <n>         数据点数量（默认: 20）
  --target <value>    靶值（默认: 100）
  --sd <value>        标准差（默认: 5）
  --cv <value>        变异系数（可选，如果提供将覆盖 SD）
  --seed <n>          随机种子（可选，用于可重现性）
  --output <file>     输出文件路径（不指定则输出到控制台）
  --format <type>     输出格式：json 或 csv（默认: json）

detect 命令选项：
  --data <values>     数据值，用逗号分隔（例如：100,102,98）
  --mean <value>      均值
  --sd <value>        标准差
  --output <file>     输出文件路径（不指定则输出到控制台）
  --format <type>     输出格式：json 或 csv（默认: json）

示例：
  # 生成 20 个数据点
  node dist/cli.js generate --analyzer AU5800 --test ALT --count 20

  # 生成数据并保存为 CSV 文件
  node dist/cli.js generate --analyzer Roche Cobas --test GLU --count 50 --format csv --output qc-data.csv

  # Westgard 规则检测
  node dist/cli.js detect --data 100,102,98,101,99 --mean 100 --sd 2

  # 生成使用可重现种子的数据
  node dist/cli.js generate --count 20 --seed 12345

  # 使用 CV 而非 SD
  node dist/cli.js generate --target 100 --cv 5 --count 30

请访问 https://github.com/your-username/laboratory-qc-simulator 查看完整文档
`);
}

/**
 * 生成命令处理
 */
function handleGenerate(args: CLIArgs): void {
  const analyzer = args.analyzer || 'AU5800';
  const test = args.test || 'ALT';
  const count = args.count || 20;
  const target = args.target || 100;
  const sd = args.sd || 5;
  const cv = args.cv;
  const seed = args.seed;
  const output = args.output;
  const format = args.format || 'json';

  // 如果提供了 CV，计算 SD
  const finalSD = cv !== undefined && cv > 0 ? (target * cv) / 100 : sd;

  // 生成数据
  const dataset = generateQCData(target, finalSD, count, seed);

  // 构建响应对象
  const response = {
    success: true,
    data: [{
      runNumber: 1,
      values: dataset.data.map(d => d.value),
      mean: dataset.statistics.mean,
      sd: dataset.statistics.sd,
      cv: dataset.statistics.cv,
    }],
    metadata: {
      analyzer,
      test,
      targetValue: target,
      sd: finalSD,
      runSize: count,
      distribution: 'normal',
    },
  };

  // 输出结果
  const outputData = format === 'csv' ? convertToCSV(response) : JSON.stringify(response, null, 2);

  if (output) {
    writeFileSync(output, outputData, 'utf-8');
    console.log(`数据已保存到: ${output}`);
  } else {
    console.log(outputData);
  }
}

/**
 * 将生成响应转换为 CSV 格式
 */
function convertToCSV(response: any): string {
  const rows: string[] = [];
  const data = response.data[0];

  // 表头
  rows.push(['Run', 'Value'].join(','));

  // 数据行
  data.values.forEach((value: number, index: number) => {
    rows.push([index + 1, value].join(','));
  });

  // 统计信息
  rows.push('');
  rows.push('Statistics,Mean,SD,CV%');
  rows.push(`Dataset 1,${data.mean},${data.sd},${data.cv}`);

  return rows.join('\n');
}

/**
 * 检测命令处理
 */
function handleDetect(args: CLIArgs): void {
  const dataStr = args.data;
  const mean = args.mean;
  const sd = args.sd;
  const output = args.output;
  const format = args.format || 'json';

  // 验证必需参数
  if (!dataStr) {
    console.error('错误: --data 参数是必需的');
    console.error('用法: node dist/cli.js detect --data <values> --mean <value> --sd <value>');
    process.exit(1);
  }

  if (mean === undefined || sd === undefined) {
    console.error('错误: --mean 和 --sd 参数是必需的');
    console.error('用法: node dist/cli.js detect --data <values> --mean <value> --sd <value>');
    process.exit(1);
  }

  // 解析数据
  const values = dataStr.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n));

  if (values.length === 0) {
    console.error('错误: 无法解析数据值，请使用逗号分隔数值');
    process.exit(1);
  }

  // 检测规则
  const status = checkAllRules(values, mean, sd);

  // 构建响应
  const response = {
    success: true,
    status: status.status,
    anyViolations: status.anyViolations,
    violationCount: status.violationCount,
    rules: status.rules.map((r: RuleDetectionResult) => ({
      rule: r.rule,
      passed: r.passed,
      violations: r.violations,
      message: r.message,
    })),
    data: {
      count: values.length,
      mean,
      sd,
    },
  };

  // 输出结果
  const outputData = format === 'csv' ? convertDetectToCSV(response) : JSON.stringify(response, null, 2);

  if (output) {
    writeFileSync(output, outputData, 'utf-8');
    console.log(`检测结果已保存到: ${output}`);
  } else {
    console.log(outputData);
  }
}

/**
 * 将检测响应转换为 CSV 格式
 */
function convertDetectToCSV(response: any): string {
  const rows: string[] = [];

  // 表头
  rows.push(['Rule', 'Passed', 'ViolationCount', 'Message'].join(','));

  // 数据行
  response.rules.forEach((rule: any) => {
    rows.push([rule.rule, rule.passed, rule.violations.length, `"${rule.message.replace(/"/g, '""')}"`].join(','));
  });

  // 统计信息
  rows.push('');
  rows.push('Summary,Value');
  rows.push(`Status,${response.status}`);
  rows.push(`AnyViolations,${response.anyViolations}`);
  rows.push(`ViolationCount,${response.violationCount}`);
  rows.push(`DataCount,${response.data.count}`);
  rows.push(`Mean,${response.data.mean}`);
  rows.push(`SD,${response.data.sd}`);

  return rows.join('\n');
}

/**
 * 主函数
 */
function main(): void {
  const args = parseCommandline();

  // 显示帮助
  if (args.help || !args.command) {
    showHelp();
    return;
  }

  // 根据命令分发
  switch (args.command) {
    case 'generate':
      handleGenerate(args);
      break;

    case 'detect':
      handleDetect(args);
      break;

    case 'help':
    case '-h':
    case '--help':
      showHelp();
      break;

    default:
      console.error(`未知命令: ${args.command}`);
      console.error(`运行 "node dist/cli.js help" 查看可用命令`);
      process.exit(1);
  }
}

// 运行主函数
main();
