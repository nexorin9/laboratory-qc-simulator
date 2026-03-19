/**
 * Westgard Rules - 多规则检测算法
 *
 * 用于实验室质量控制的 Westgard 多规则检测算法实现。
 * 这些规则用于识别分析过程中的随机误差和系统误差。
 */

// Westgard 规则类型枚举
export enum WestgardRuleType {
  /**
   * 1_2s: 单个控制值超过均值±2SD
   * 用于警告，可能存在问题
   */
  ONE_TWO_S = '1_2s',

  /**
   * 1_3s: 单个控制值超过均值±3SD
   * 违反此规则表示存在随机误差，应拒绝运行
   */
  ONE_THREE_S = '1_3s',

  /**
   * 2_2s: 连续两个控制值都超过均值±2SD（同侧）
   * 表示可能存在系统误差
   */
  TWO_TWO_S = '2_2s',

  /**
   * R_4s: 同一批次中，两个控制值的差值超过±4SD
   * 表示存在随机误差
   */
  R_FOUR_S = 'R_4s',

  /**
   * 4_1s: 连续四个控制值都超过均值±1SD（同侧）
   * 表示可能存在系统误差
   */
  FOUR_ONE_S = '4_1s',

  /**
   * 10_x: 连续十个控制值都在均值的同一侧
   * 表示存在系统偏移
   */
  TEN_X = '10_x',
}

/**
 * 规则检测结果
 */
export interface RuleDetectionResult {
  rule: WestgardRuleType;
  passed: boolean;
  violations: number[]; // 违反规则的索引位置
  message: string;
}

/**
 * 整体质控状态
 */
export interface QCStatus {
  status: 'in_control' | 'out_of_control' | 'warning';
  rules: RuleDetectionResult[];
  anyViolations: boolean;
  violationCount: number;
  lastRun: number;
}

/**
 * 控制限配置
 */
export interface ControlLimits {
  mean: number;
  sd: number;
  limits: {
    oneSD: [number, number];   // ±1SD
    twoSD: [number, number];   // ±2SD
    threeSD: [number, number]; // ±3SD
  };
}

/**
 * 创建控制限配置
 * @param mean 靶值（均值）
 * @param sd 标准差
 */
export function createControlLimits(mean: number, sd: number): ControlLimits {
  return {
    mean,
    sd,
    limits: {
      oneSD: [mean - sd, mean + sd],
      twoSD: [mean - 2 * sd, mean + 2 * sd],
      threeSD: [mean - 3 * sd, mean + 3 * sd],
    },
  };
}

/**
 * 判断值在均值的哪一侧
 */
export function getSide(value: number, mean: number): 'left' | 'right' | 'equal' {
  if (Math.abs(value - mean) < 1e-10) {return 'equal';}
  return value > mean ? 'right' : 'left';
}

/**
 * 检查单个规则
 * @param rule 规则类型
 * @param data 控制值数组
 * @param controlLimits 控制限配置
 */
export function checkSingleRule(
  rule: WestgardRuleType,
  data: number[],
  controlLimits: ControlLimits
): RuleDetectionResult {
  const { mean, limits } = controlLimits;
  const violations: number[] = [];

  switch (rule) {
    case WestgardRuleType.ONE_TWO_S: {
      // 1_2s: 单个值超过均值±2SD
      for (let i = 0; i < data.length; i++) {
        const value = data[i];
        if (value < limits.twoSD[0] || value > limits.twoSD[1]) {
          violations.push(i);
        }
      }
      break;
    }

    case WestgardRuleType.ONE_THREE_S: {
      // 1_3s: 单个值超过均值±3SD
      for (let i = 0; i < data.length; i++) {
        const value = data[i];
        if (value < limits.threeSD[0] || value > limits.threeSD[1]) {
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
        const prevTwoSD = Math.abs(data[i - 1] - mean) >= 2 * controlLimits.sd;
        const currTwoSD = Math.abs(data[i] - mean) >= 2 * controlLimits.sd;

        if (prevSide === currSide && prevSide !== 'equal' && prevTwoSD && currTwoSD) {
          violations.push(i - 1, i);
        }
      }
      break;
    }

    case WestgardRuleType.R_FOUR_S: {
      // R_4s: 同一批次中，两个控制值差值超过±4SD
      // 通常用于成对数据（如高低值质控）
      for (let i = 1; i < data.length; i++) {
        const diff = Math.abs(data[i] - data[i - 1]);
        if (diff > 4 * controlLimits.sd) {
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
        const allBeyondOneSD = sides.every(s => Math.abs(data[i - 3 + sides.indexOf(s)] - mean) >= controlLimits.sd);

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
 * 检查所有规则
 * @param data 控制值数组
 * @param controlLimits 控制限配置
 * @param rules 要检查的规则列表（默认检查所有规则）
 */
export function checkAllRules(
  data: number[],
  controlLimits: ControlLimits,
  rules: WestgardRuleType[] = Object.values(WestgardRuleType)
): QCStatus {
  const results: RuleDetectionResult[] = [];

  for (const rule of rules) {
    const result = checkSingleRule(rule, data, controlLimits);
    results.push(result);
  }

  const anyViolations = results.some(r => !r.passed);
  const violationCount = results.reduce((count, r) => count + r.violations.length, 0);

  let status: QCStatus['status'] = 'in_control';
  if (anyViolations) {
    // 如果有 1_3s 或 R_4s 违反，直接判定为 out_of_control
    const highSeverityViolations = results.filter(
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
    rules: results,
    anyViolations,
    violationCount,
    lastRun: data.length,
  };
}

/**
 * 检测单个值是否违反规则（用于实时监测）
 * @param newValue 新的控制值
 * @param history 历史控制值
 * @param controlLimits 控制限配置
 */
export function checkValue(
  newValue: number,
  history: number[],
  controlLimits: ControlLimits
): RuleDetectionResult[] {
  const allData = [...history, newValue];
  const status = checkAllRules(allData, controlLimits);
  return status.rules;
}
