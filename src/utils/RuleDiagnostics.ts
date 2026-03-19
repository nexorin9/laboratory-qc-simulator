/**
 * Rule Diagnostics - Westgard 规则违反诊断系统
 *
 * 当检测到 Westgard 规则 violation 时，提供可能的原因分析和建议解决方案。
 * 这个模块帮助实验室技术人员快速定位和解决质控问题。
 */

import { WestgardRuleType, RuleDetectionResult, QCStatus } from '../rules/WestgardRules';

/**
 * 诊断严重级别
 */
export enum DiagnosticSeverity {
  /** 警告 - 需要注意但不会导致运行拒绝 */
  WARNING = 'warning',
  /** 关注 - 应 Investigate 问题 */
  ALERT = 'alert',
  /** 关键 - 必须立即处理 */
  CRITICAL = 'critical',
  /** 信息 - 仅提供信息 */
  INFO = 'info',
}

/**
 * 问题原因分类
 */
export enum ProblemCategory {
  /** 随机误差 - Random error */
  RANDOM = 'random',
  /** 系统误差 - Systematic error */
  SYSTEMATIC = 'systematic',
  /** 操作错误 - Operator error */
  OPERATOR = 'operator',
  /** 设备问题 - equipment issue */
  EQUIPMENT = 'equipment',
  /** 试剂/校准 - Reagent/calibration */
  REAGENT = 'reagent',
  /** 样品问题 - Sample issue */
  SAMPLE = 'sample',
  /** 环境因素 - Environmental */
  ENVIRONMENTAL = 'environmental',
  /** 无异常 - No problem detected */
  NONE = 'none',
}

/**
 * 诊断建议条目
 */
export interface DiagnosticSuggestion {
  /** 建议 ID */
  id: string;
  /** 建议文本 */
  text: string;
  /** 执行优先级（1-5，5 为最高） */
  priority: number;
  /** 类别 */
  category: ProblemCategory;
}

/**
 * 完整的诊断结果
 */
export interface DiagnosticResult {
  /** 诊断 ID */
  id: string;
  /** 规则名称 */
  rule: WestgardRuleType;
  /** 诊断严重级别 */
  severity: DiagnosticSeverity;
  /** 问题原因分类 */
  category: ProblemCategory;
  /** 问题描述 */
  description: string;
  /** 可能原因列表 */
  possibleCauses: string[];
  /** 建议措施 */
  suggestions: DiagnosticSuggestion[];
  /** 关联规则（当多个规则同时违反时） */
  relatedRules?: WestgardRuleType[];
  /** 置信度（0-100） */
  confidence: number;
}

/**
 * 诊断上下文 - 包含完整的质控状态
 */
export interface DiagnosticContext {
  ruleDetection: RuleDetectionResult;
  qcStatus: QCStatus;
  data: number[];
  controlLimits: {
    mean: number;
    sd: number;
  };
  metadata?: {
    analyzer?: string;
    test?: string;
    runNumber?: number;
    timestamp?: string;
  };
}

/**
 * 诊断模板 - 预定义的诊断规则
 */
interface DiagnosticTemplate {
  rule: WestgardRuleType;
  /** 严重级别 */
  severity: DiagnosticSeverity;
  /** 问题分类 */
  category: ProblemCategory;
  /** 简短描述 */
  shortDescription: string;
  /** 详细描述 */
  detailedDescription: string;
  /** 可能原因 */
  possibleCauses: string[];
  /** 建议 */
  suggestions: DiagnosticSuggestion[];
  /** 置信度 */
  confidence: number;
}

/**
 * Westgard 规则诊断模板库
 *
 * 基于临床实验室标准委员会（CLSI）指南和常见实践经验。
 */
const DIAGNOSTIC_TEMPLATES: DiagnosticTemplate[] = [
  {
    rule: WestgardRuleType.ONE_TWO_S,
    severity: DiagnosticSeverity.WARNING,
    category: ProblemCategory.RANDOM,
    shortDescription: '警告级别：单值超过±2SD',
    detailedDescription: '单个控制值超出均值±2SD范围，这通常是随机误差的早期信号。虽然不必须拒绝运行，但应密切监控后续数据点。',
    possibleCauses: [
      '分析仪管路或比色杯残留（轻微）',
      '样品基质效应（轻微）',
      '试剂批次间的微小差异',
      '温度波动',
      '读数时的偶然干扰',
    ],
    suggestions: [
      {
        id: '1_2s_sugg_1',
        text: '监测后续数据点，观察是否连续同侧',
        priority: 3,
        category: ProblemCategory.RANDOM,
      },
      {
        id: '1_2s_sugg_2',
        text: '清洁仪器管路和比色杯',
        priority: 2,
        category: ProblemCategory.OPERATOR,
      },
      {
        id: '1_2s_sugg_3',
        text: '检查试剂是否在有效期内',
        priority: 2,
        category: ProblemCategory.REAGENT,
      },
    ],
    confidence: 70,
  },
  {
    rule: WestgardRuleType.ONE_THREE_S,
    severity: DiagnosticSeverity.CRITICAL,
    category: ProblemCategory.RANDOM,
    shortDescription: '关键：单值超过±3SD - 拒绝运行',
    detailedDescription: '单个控制值超出均值±3SD，这表示存在显著的随机误差。根据 Westgard 规则，应立即拒绝当前运行并调查原因。',
    possibleCauses: [
      '样品具有高脂血、溶血或黄疸',
      '比色杯污染或划痕',
      '试剂污染或变质',
      '仪器光源或检测器故障',
      '校准曲线漂移',
      '操作失误（加样错误）',
    ],
    suggestions: [
      {
        id: '1_3s_sugg_1',
        text: '立即停止当前运行，检查所有样品',
        priority: 5,
        category: ProblemCategory.OPERATOR,
      },
      {
        id: '1_3s_sugg_2',
        text: '重新 Analyze 控制品（fresh control）',
        priority: 5,
        category: ProblemCategory.OPERATOR,
      },
      {
        id: '1_3s_sugg_3',
        text: '检查样品是否存在干扰物质（溶血、脂血、黄疸）',
        priority: 4,
        category: ProblemCategory.SAMPLE,
      },
      {
        id: '1_3s_sugg_4',
        text: '清洁或更换比色杯',
        priority: 4,
        category: ProblemCategory.EQUIPMENT,
      },
      {
        id: '1_3s_sugg_5',
        text: '检查试剂状态，必要时更换新批次',
        priority: 4,
        category: ProblemCategory.REAGENT,
      },
      {
        id: '1_3s_sugg_6',
        text: '执行仪器维护保养（清洁光路、检查光源）',
        priority: 3,
        category: ProblemCategory.EQUIPMENT,
      },
    ],
    confidence: 90,
  },
  {
    rule: WestgardRuleType.TWO_TWO_S,
    severity: DiagnosticSeverity.ALERT,
    category: ProblemCategory.SYSTEMATIC,
    shortDescription: '系统误差：连续 two 值同侧超过±2SD',
    detailedDescription: '连续两个控制值都在均值同一侧且都超过±2SD，这强烈提示存在系统误差（偏移）。不应该简单地归因于偶然误差。',
    possibleCauses: [
      '试剂变质（逐渐失效）',
      '校准品 wrongly reconstituted',
      '仪器光路偏移（逐渐）',
      '温度控制系统故障（缓慢偏移）',
      '样品 distinguish 问题（基质效应累积）',
      '分析仪预热不足',
    ],
    suggestions: [
      {
        id: '2_2s_sugg_1',
        text: '停止运行，重新 Analyze 新鲜控制品',
        priority: 5,
        category: ProblemCategory.OPERATOR,
      },
      {
        id: '2_2s_sugg_2',
        text: '检查试剂是否 expired 或储存不当',
        priority: 4,
        category: ProblemCategory.REAGENT,
      },
      {
        id: '2_2s_sugg_3',
        text: '执行仪器校准验证',
        priority: 4,
        category: ProblemCategory.EQUIPMENT,
      },
      {
        id: '2_2s_sugg_4',
        text: '检查实验室环境温度是否稳定',
        priority: 3,
        category: ProblemCategory.ENVIRONMENTAL,
      },
      {
        id: '2_2s_sugg_5',
        text: '检查样品 Preparation 是否一致',
        priority: 3,
        category: ProblemCategory.OPERATOR,
      },
    ],
    confidence: 85,
  },
  {
    rule: WestgardRuleType.R_FOUR_S,
    severity: DiagnosticSeverity.CRITICAL,
    category: ProblemCategory.RANDOM,
    shortDescription: '关键：同批次两值差异超过±4SD',
    detailedDescription: '同一批次中，两个控制值（如高低值）的差值超过±4SD，这表示存在严重的随机误差或批次内不一致性。',
    possibleCauses: [
      '两个控制品 Preparation 不一致',
      '试剂 pipetting 误差大',
      '仪器管路清洗不彻底（ carryover ）',
      '比色杯 rotation 问题',
      '.operator error in loading controls',
    ],
    suggestions: [
      {
        id: 'r4s_sugg_1',
        text: '立即停止运行，检查高低值 control Preparation',
        priority: 5,
        category: ProblemCategory.OPERATOR,
      },
      {
        id: 'r4s_sugg_2',
        text: '重新 prepared 控制品（freshly opened vial）',
        priority: 5,
        category: ProblemCategory.OPERATOR,
      },
      {
        id: 'r4s_sugg_3',
        text: '检查 pipette 校准状态',
        priority: 4,
        category: ProblemCategory.EQUIPMENT,
      },
      {
        id: 'r4s_sugg_4',
        text: '清洁仪器管路，检查 carryover',
        priority: 4,
        category: ProblemCategory.EQUIPMENT,
      },
      {
        id: 'r4s_sugg_5',
        text: '手动操作检查仪器机械部分',
        priority: 3,
        category: ProblemCategory.OPERATOR,
      },
    ],
    confidence: 88,
  },
  {
    rule: WestgardRuleType.FOUR_ONE_S,
    severity: DiagnosticSeverity.ALERT,
    category: ProblemCategory.SYSTEMATIC,
    shortDescription: '系统误差：连续 4 值同侧超过±1SD',
    detailedDescription: '连续四个控制值都在均值同一侧且都超过±1SD，指示存在持续的系统偏移。这通常是缓慢漂移或阶跃变化的早期信号。',
    possibleCauses: [
      '试剂逐渐失效（反应力下降）',
      '仪器צעד光路逐渐偏移',
      '温度缓慢变化',
      '样品基质效应逐渐累积',
      '标准曲线漂移',
    ],
    suggestions: [
      {
        id: '4_1s_sugg_1',
        text: '监测后续数据，确认趋势方向',
        priority: 4,
        category: ProblemCategory.SYSTEMATIC,
      },
      {
        id: '4_1s_sugg_2',
        text: '执行维护保养（清洁、更换试剂）',
        priority: 3,
        category: ProblemCategory.OPERATOR,
      },
      {
        id: '4_1s_sugg_3',
        text: '重新校准仪器',
        priority: 3,
        category: ProblemCategory.EQUIPMENT,
      },
      {
        id: '4_1s_sugg_4',
        text: '检查环境温度是否稳定',
        priority: 2,
        category: ProblemCategory.ENVIRONMENTAL,
      },
    ],
    confidence: 80,
  },
  {
    rule: WestgardRuleType.TEN_X,
    severity: DiagnosticSeverity.ALERT,
    category: ProblemCategory.SYSTEMATIC,
    shortDescription: '系统误差：连续 10 值同侧',
    detailedDescription: '连续十个控制值都在均值同一侧，这强烈指示存在系统偏移。随机误差通常不会产生如此长的同侧序列。',
    possibleCauses: [
      '校准错误（systematic bias）',
      '试剂批次更换（new lot alteration）',
      '仪器光路偏移',
      '温度系统偏差',
      '样品基质效应',
      '方法学比较偏差',
    ],
    suggestions: [
      {
        id: '10x_sugg_1',
        text: '停止运行，立即调查根源',
        priority: 5,
        category: ProblemCategory.SYSTEMATIC,
      },
      {
        id: '10x_sugg_2',
        text: '重新 prepared 控制品，排除 Preparation 误差',
        priority: 4,
        category: ProblemCategory.OPERATOR,
      },
      {
        id: '10x_sugg_3',
        text: '执行仪器全面校准',
        priority: 4,
        category: ProblemCategory.EQUIPMENT,
      },
      {
        id: '10x_sugg_4',
        text: '检查试剂是否更换批次（new lot）',
        priority: 4,
        category: ProblemCategory.REAGENT,
      },
      {
        id: '10x_sugg_5',
        text: '如果连续 20 值仍同侧，必须重新校准',
        priority: 5,
        category: ProblemCategory.EQUIPMENT,
      },
    ],
    confidence: 92,
  },
];

/**
 * 多规则关联模式
 *
 * 当多个规则同时违反时的综合诊断。
 */
const RULE_ASSOCIATION_PATTERNS: {
  rules: WestgardRuleType[];
  description: string;
  severity: DiagnosticSeverity;
  category: ProblemCategory;
  causes: string[];
  suggestions: DiagnosticSuggestion[];
}[] = [
  {
    rules: [WestgardRuleType.ONE_THREE_S, WestgardRuleType.TWO_TWO_S],
    description: '随机误差 + 系统误差',
    severity: DiagnosticSeverity.CRITICAL,
    category: ProblemCategory.RANDOM,
    causes: [
      '严重的随机误差同时叠加系统偏移',
      '仪器部分故障（既有随机波动又有系统偏移）',
      '试剂严重变质',
      '样品存在强干扰物质',
    ],
    suggestions: [
      {
        id: 'assoc_1',
        text: '立即停止所有运行',
        priority: 5,
        category: ProblemCategory.OPERATOR,
      },
      {
        id: 'assoc_2',
        text: '全面检查仪器状态',
        priority: 5,
        category: ProblemCategory.EQUIPMENT,
      },
      {
        id: 'assoc_3',
        text: '更换试剂验证',
        priority: 4,
        category: ProblemCategory.REAGENT,
      },
    ],
  },
  {
    rules: [WestgardRuleType.FOUR_ONE_S, WestgardRuleType.TEN_X],
    description: '持续系统偏移',
    severity: DiagnosticSeverity.ALERT,
    category: ProblemCategory.SYSTEMATIC,
    causes: [
      '持续的系统误差',
      '校准错误未被及时发现',
      '试剂逐渐失效',
      '环境温度持续偏离',
    ],
    suggestions: [
      {
        id: 'assoc_4',
        text: '立即执行校准验证',
        priority: 5,
        category: ProblemCategory.EQUIPMENT,
      },
      {
        id: 'assoc_5',
        text: '重新准备控制品',
        priority: 4,
        category: ProblemCategory.OPERATOR,
      },
      {
        id: 'assoc_6',
        text: '检查环境条件',
        priority: 3,
        category: ProblemCategory.ENVIRONMENTAL,
      },
    ],
  },
  {
    rules: [WestgardRuleType.R_FOUR_S, WestgardRuleType.ONE_THREE_S],
    description: '批次内不一致 + 随机误差',
    severity: DiagnosticSeverity.CRITICAL,
    category: ProblemCategory.RANDOM,
    causes: [
      '严重的 pipetting 误差',
      '仪器管路严重污染（carryover）',
      'control material 不均匀',
      'operator error in load sequence',
    ],
    suggestions: [
      {
        id: 'assoc_7',
        text: '停止运行',
        priority: 5,
        category: ProblemCategory.OPERATOR,
      },
      {
        id: 'assoc_8',
        text: '检查 pipette 校准',
        priority: 5,
        category: ProblemCategory.EQUIPMENT,
      },
      {
        id: 'assoc_9',
        text: '彻底清洁管路',
        priority: 4,
        category: ProblemCategory.EQUIPMENT,
      },
    ],
  },
  {
    rules: [WestgardRuleType.ONE_TWO_S, WestgardRuleType.FOUR_ONE_S, WestgardRuleType.TEN_X],
    description: '误差逐渐累积',
    severity: DiagnosticSeverity.ALERT,
    category: ProblemCategory.SYSTEMATIC,
    causes: [
      '误差正在逐渐累积',
      '仪器性能正在恶化',
      '试剂正在逐渐失效',
      '需要密切监控',
    ],
    suggestions: [
      {
        id: 'assoc_10',
        text: '增加质控频率',
        priority: 4,
        category: ProblemCategory.OPERATOR,
      },
      {
        id: 'assoc_11',
        text: '安排预防性维护',
        priority: 3,
        category: ProblemCategory.EQUIPMENT,
      },
      {
        id: 'assoc_12',
        text: '准备应急预案',
        priority: 3,
        category: ProblemCategory.OPERATOR,
      },
    ],
  },
];

/**
 * 计算数据的统计特征
 */
function calculateStatistics(data: number[]): {
  mean: number;
  sd: number;
  cv: number;
  min: number;
  max: number;
  range: number;
} {
  if (data.length === 0) {
    return { mean: 0, sd: 0, cv: 0, min: 0, max: 0, range: 0 };
  }

  const mean = data.reduce((a, b) => a + b, 0) / data.length;
  const variance =
    data.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / data.length;
  const sd = Math.sqrt(variance);
  const cv = (sd / mean) * 100;

  return {
    mean,
    sd,
    cv,
    min: Math.min(...data),
    max: Math.max(...data),
    range: Math.max(...data) - Math.min(...data),
  };
}

/**
 * 分析数据的趋势
 */
function analyzeTrend(data: number[]): {
  isIncreasing: boolean;
  isDecreasing: boolean;
  slope: number;
  hasDrift: boolean;
  driftStart?: number;
} {
  if (data.length < 2) {
    return { isIncreasing: false, isDecreasing: false, slope: 0, hasDrift: false };
  }

  // 简单线性回归计算斜率
  const n = data.length;
  const xValues = Array.from({ length: n }, (_, i) => i);
  const sumX = xValues.reduce((a, b) => a + b, 0);
  const sumY = data.reduce((a, b) => a + b, 0);
  const sumXY = xValues.reduce((sum, x, i) => sum + x * data[i], 0);
  const sumX2 = xValues.reduce((sum, x) => sum + x * x, 0);

  const denominator = n * sumX2 - sumX * sumX;
  const slope = denominator === 0 ? 0 : (n * sumXY - sumX * sumY) / denominator;

  // 归一化斜率（每10个点的变化）
  const normalizedSlope = (slope / data[0]) * 1000;

  // 检测是否有趋势（斜率显著不为零）
  const hasDrift = Math.abs(normalizedSlope) > 0.5;

  return {
    isIncreasing: slope > 0,
    isDecreasing: slope < 0,
    slope: normalizedSlope,
    hasDrift,
  };
}

/**
 * 规则诊断器主类
 */
export class RuleDiagnostics {
  /**
   * 根据规则检测结果生成诊断
   * @param ruleDetection 规则检测结果
   * @param data 控制值数据
   * @param controlLimits 控制限配置
   * @param metadata 元数据（分析仪、测试类型等）
   */
  diagnose(
    ruleDetection: RuleDetectionResult,
    data: number[],
    controlLimits: { mean: number; sd: number },
    metadata?: { analyzer?: string; test?: string }
  ): DiagnosticResult {
    const statistics = calculateStatistics(data);
    const trend = analyzeTrend(data);

    // 查找匹配的诊断模板
    const template = DIAGNOSTIC_TEMPLATES.find(
      (t) => t.rule === ruleDetection.rule
    );

    if (!template) {
      return this.createFallbackDiagnostic(ruleDetection, data, controlLimits);
    }

    // 结合实际数据分析
    const enhancedCauses = this.enhanceCauses(
      template.possibleCauses,
      ruleDetection,
      statistics,
      trend,
      controlLimits
    );

    const enhancedSuggestions = this.enhanceSuggestions(
      template.suggestions,
      ruleDetection,
      statistics,
      trend
    );

    return {
      id: this.generateDiagnosticId(ruleDetection.rule),
      rule: ruleDetection.rule,
      severity: template.severity,
      category: template.category,
      description: template.detailedDescription,
      possibleCauses: enhancedCauses,
      suggestions: enhancedSuggestions,
      confidence: template.confidence,
    };
  }

  /**
   * 增强可能原因（结合实际数据分析）
   */
  private enhanceCauses(
    baseCauses: string[],
    ruleDetection: RuleDetectionResult,
    statistics: { mean: number; sd: number; cv: number; min: number; max: number; range: number },
    trend: { isIncreasing: boolean; isDecreasing: boolean; slope: number; hasDrift: boolean },
    controlLimits: { mean: number; sd: number }
  ): string[] {
    const enhanced = [...baseCauses];

    // 根据 CV 判断精密度
    if (statistics.cv > 5) {
      enhanced.push(
        `CV 值较高 (${statistics.cv.toFixed(2)}%)，提示精密度较差`
      );
    }

    // 根据趋势判断
    if (trend.hasDrift) {
      if (trend.isIncreasing) {
        enhanced.push('数据呈现上升趋势，可能为正向漂移');
      } else {
        enhanced.push('数据呈现下降趋势，可能为负向漂移');
      }
    }

    // 根据 violations 的位置判断
    if (ruleDetection.violations.length > 0) {
      const firstViolation = ruleDetection.violations[0];
      const lastViolation =
        ruleDetection.violations[ruleDetection.violations.length - 1];

      if (firstViolation > ruleDetection.violations.length) {
        // 不是itial violations
      }
    }

    // 根据 range 判断
    if (statistics.range > 4 * controlLimits.sd) {
      enhanced.push('数据范围较大，可能存在离群值');
    }

    return enhanced;
  }

  /**
   * 增强建议（结合实际数据）
   */
  private enhanceSuggestions(
    baseSuggestions: DiagnosticSuggestion[],
    ruleDetection: RuleDetectionResult,
    statistics: { mean: number; sd: number; cv: number; min: number; max: number; range: number },
    trend: { isIncreasing: boolean; isDecreasing: boolean; slope: number; hasDrift: boolean }
  ): DiagnosticSuggestion[] {
    const enhanced = [...baseSuggestions];

    // 如果数据呈现趋势，添加趋势相关建议
    if (trend.hasDrift) {
      enhanced.push({
        id: `drift_sugg_${ruleDetection.rule}`,
        text: `检测到 ${trend.isIncreasing ? '上升' : '下降'}趋势，建议检查系统偏移`,
        priority: 4,
        category: ProblemCategory.SYSTEMATIC,
      });
    }

    // 如果 CV 高，添加精密度相关建议
    if (statistics.cv > 3) {
      enhanced.push({
        id: `cv_sugg_${ruleDetection.rule}`,
        text: 'CV 值偏高，建议检查 pipette 校准和操作规范',
        priority: 3,
        category: ProblemCategory.OPERATOR,
      });
    }

    return enhanced;
  }

  /**
   * 生成回退诊断（当模板未找到时）
   */
  private createFallbackDiagnostic(
    ruleDetection: RuleDetectionResult,
    data: number[],
    controlLimits: { mean: number; sd: number }
  ): DiagnosticResult {
    const statistics = calculateStatistics(data);

    return {
      id: this.generateDiagnosticId(ruleDetection.rule, 'fallback'),
      rule: ruleDetection.rule,
      severity: DiagnosticSeverity.WARNING,
      category: ProblemCategory.NONE,
      description: `规则 ${ruleDetection.rule} 违反 ${
        ruleDetection.violations.length
      } 次。未能找到详细诊断模板，请参考仪器手册或联系技术支持。`,
      possibleCauses: [
        '仪器需要维护',
        '试剂需要更换',
        '操作可能存在误差',
        '环境条件可能不适宜',
      ],
      suggestions: [
        {
          id: 'fallback_1',
          text: '重新 Analyze 控制品',
          priority: 3,
          category: ProblemCategory.OPERATOR,
        },
        {
          id: 'fallback_2',
          text: '检查仪器状态',
          priority: 3,
          category: ProblemCategory.EQUIPMENT,
        },
        {
          id: 'fallback_3',
          text: '查阅仪器手册',
          priority: 2,
          category: ProblemCategory.NONE,
        },
      ],
      confidence: 50,
    };
  }

  /**
   * 检查多个规则的关联模式
   */
  checkRuleAssociations(
    violations: RuleDetectionResult[]
  ): DiagnosticResult[] {
    const results: DiagnosticResult[] = [];

    const violationRules = violations
      .filter((v) => !v.passed)
      .map((v) => v.rule);

    // 检查每个关联模式
    for (const pattern of RULE_ASSOCIATION_PATTERNS) {
      const allRulesPresent = pattern.rules.every((r) =>
        violationRules.includes(r)
      );

      if (allRulesPresent) {
        results.push({
          id: this.generateAssociationId(pattern.rules),
          rule: WestgardRuleType.ONE_TWO_S, // primary rule
          severity: pattern.severity,
          category: pattern.category,
          description: pattern.description,
          possibleCauses: pattern.causes,
          suggestions: pattern.suggestions,
          relatedRules: pattern.rules,
          confidence: 85,
        });
      }
    }

    return results;
  }

  /**
   * 从完整的质控状态生成诊断
   */
  diagnoseFromStatus(
    qcStatus: QCStatus,
    data: number[],
    controlLimits: { mean: number; sd: number },
    metadata?: { analyzer?: string; test?: string }
  ): {
    diagnostics: DiagnosticResult[];
    ruleAssociations: DiagnosticResult[];
    summary: string;
  } {
    // 为每个违反的规则生成诊断
    const diagnostics = qcStatus.rules
      .filter((r) => !r.passed)
      .map((ruleResult) =>
        this.diagnose(ruleResult, data, controlLimits, metadata)
      );

    // 检查关联模式
    const ruleAssociations = this.checkRuleAssociations(qcStatus.rules);

    // 生成综合摘要
    const summary = this.generateSummary(diagnostics, ruleAssociations, qcStatus);

    return {
      diagnostics,
      ruleAssociations,
      summary,
    };
  }

  /**
   * 生成综合摘要
   */
  private generateSummary(
    diagnostics: DiagnosticResult[],
    ruleAssociations: DiagnosticResult[],
    qcStatus: QCStatus
  ): string {
    if (diagnostics.length === 0 && ruleAssociations.length === 0) {
      return '所有 Westgard 规则均通过，质控状态良好。';
    }

    const criticalCount = diagnostics.filter(
      (d) => d.severity === DiagnosticSeverity.CRITICAL
    ).length;
    const alertCount = diagnostics.filter(
      (d) => d.severity === DiagnosticSeverity.ALERT
    ).length;
    const warningCount = diagnostics.filter(
      (d) => d.severity === DiagnosticSeverity.WARNING
    ).length;

    const parts: string[] = [];

    if (criticalCount > 0) {
      parts.push(`${criticalCount} 个关键问题需要立即处理`);
    }

    if (alertCount > 0) {
      parts.push(`${alertCount} 个系统误差告警需要 Investigate`);
    }

    if (warningCount > 0) {
      parts.push(`${warningCount} 个警告需要关注`);
    }

    if (ruleAssociations.length > 0) {
      parts.push(`${ruleAssociations.length} 个规则关联模式被检测到`);
    }

    return parts.length > 0 ? parts.join('；') + '。' : '质控状态正常。';
  }

  /**
   * 生成诊断 ID
   */
  private generateDiagnosticId(rule: WestgardRuleType, suffix?: string): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const ruleSuffix = rule.replace('_', '').replace('_', '');
    return suffix
      ? `DIAG_${ruleSuffix}_${suffix}_${timestamp}`
      : `DIAG_${ruleSuffix}_${timestamp}`;
  }

  /**
   * 生成关联 ID
   */
  private generateAssociationId(rules: WestgardRuleType[]): string {
    const ruleCodes = rules
      .map((r) => r.replace('_', '').replace('_', ''))
      .sort()
      .join('_');
    const timestamp = Date.now().toString(36).toUpperCase();
    return `ASSOC_${ruleCodes}_${timestamp}`;
  }
}

/**
 * 导出默认实例
 */
export const ruleDiagnostics = new RuleDiagnostics();

/**
 * 诊断结果导出格式
 */
export interface DiagnosticExport {
  diagnostics: DiagnosticResult[];
  ruleAssociations: DiagnosticResult[];
  summary: string;
  timestamp: string;
}

/**
 * 将诊断结果转换为 CSV 友好格式
 */
export function convertDiagnosticsToFlat(
  diagnosticResult: DiagnosticResult[]
): {
  id: string;
  rule: string;
  severity: string;
  category: string;
  description: string;
  possibleCauses: string;
  suggestions: string;
  confidence: number;
}[] {
  return diagnosticResult.map((d) => ({
    id: d.id,
    rule: d.rule,
    severity: d.severity,
    category: d.category,
    description: d.description,
    possibleCauses: JSON.stringify(d.possibleCauses),
    suggestions: JSON.stringify(d.suggestions),
    confidence: d.confidence,
  }));
}
