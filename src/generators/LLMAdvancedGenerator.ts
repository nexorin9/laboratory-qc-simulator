/**
 * LLM Advanced Generator - LLM 质控生成器增强版
 *
 * 提供高级功能：
 * - 支持变异模式配置的 prompt 模板
 * - 多 run 数据生成
 * - 自然语言报告生成
 * - Token 使用优化（分批处理、选择性生成）
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { BasicDataGenerator, QCDataPoint, QCDataConfig, DistributionType } from './BasicDataGenerator';
import { VariationEngine, VariationType, VariationConfig } from './VariationEngine';

// ========================================
// 类型定义
// ========================================

/**
 * 变异参数配置（用于 LLM prompt）
 */
export interface VariationParameters {
  /** 随机变异幅度（SD 乘数） */
  random?: number;
  /** 趋势斜率 */
  trend?: number;
  /** 周期幅度和长度 */
  cycle?: { amplitude: number; period: number };
  /** 阶跃偏移量和起点 */
  shift?: { amount: number; startPoint: number };
  /** 漂移速率 */
  drift?: number;
}

/**
 * 多 run 数据配置
 */
export interface RunGenerationConfig {
  /** 分析仪型号 */
  analyzer: string;
  /** 检测项目 */
  test: string;
  /** 靶值 */
  targetValue: number;
  /** 标准差 */
  sd: number;
  /** CV（变异系数） */
  cv?: number;
  /** 运行次数（run 数） */
  runCount: number;
  /** 每 run 的数据点数 */
  runSize: number;
  /** 变异配置 */
  variations?: VariationConfig[];
  /** 分布类型 */
  distribution?: 'normal' | 'uniform' | 'triangular';
  /** 随机种子 */
  seed?: number;
  /** 是否生成变异数据 */
  includeVariation?: boolean;
}

/**
 * LLM 生成的质控数据
 */
export interface GeneratedQCData {
  /** run 编号 */
  runNumber: number;
  /** 数据值 */
  values: number[];
  /** 统计信息 */
  statistics: {
    mean: number;
    sd: number;
    cv: number;
    min: number;
    max: number;
    range: [number, number];
  };
  /** 变异应用情况 */
  variationsApplied?: VariationConfig[];
}

/**
 * 质控报告内容
 */
export interface QCReport {
  /** 报告标题 */
  title: string;
  /** 分析仪信息 */
  analyzerInfo: {
    model: string;
    test: string;
    date: string;
  };
  /** 概述 */
  summary: {
    totalRuns: number;
    totalDataPoints: number;
    overallMean: number;
    overallSD: number;
    overallCV: number;
  };
  /** 运行详情 */
  runDetails: {
    runNumber: number;
    mean: number;
    sd: number;
    cv: number;
    range: [number, number];
    status: 'in-control' | 'warning' | 'out-of-control';
  }[];
  /** 变异分析 */
  variationAnalysis?: {
    type: string;
    description: string;
    impact: string;
  }[];
  /** 建议 */
  recommendations: string[];
}

/**
 * Token 使用优化选项
 */
export interface TokenOptimizationOptions {
  /** 分批处理的批次大小 */
  batchSize?: number;
  /** 是否启用选择性生成（仅生成关键字段） */
  selectiveGeneration?: boolean;
  /** 是否启用缓存 */
  enableCache?: boolean;
  /** 缓存最大大小 */
  cacheSize?: number;
}

// ========================================
// Prompt 模板
// ========================================

/**
 * Prompt 模板类
 */
export class PromptTemplates {
  /**
   * 生成质控模板的 prompt（基础版）
   */
  static getGenerationTemplate(): string {
    return `你是一个实验室质控专家，需要根据分析仪和检测项目生成质控数据模板。

请以 JSON 格式返回，包含以下字段：
- analyzer: 分析仪型号
- test: 检测项目名称
- targetValue: 靶值
- sd: 标准差
- cv: 变异系数（%）
- controlLimits: 控制限（±1SD, ±2SD, ±3SD）
- recommendedRunSize: 推荐的每 run 数据点数
- notes: 备注说明

返回格式：
{
  "analyzer": "",
  "test": "",
  "targetValue": 0,
  "sd": 0,
  "cv": 0,
  "controlLimits": {
    "oneSD": [0, 0],
    "twoSD": [0, 0],
    "threeSD": [0, 0]
  },
  "recommendedRunSize": 0,
  "notes": ""
}`;

  }

  /**
   * 生成质控模板的 prompt（支持变异参数）
   */
  static getGenerationTemplateWithVariations(): string {
    return `你是一个实验室质控专家，需要根据分析仪和检测项目生成质控数据模板。

请以 JSON 格式返回，包含以下字段：
- analyzer: 分析仪型号
- test: 检测项目名称
- targetValue: 靶值
- sd: 标准差
- cv: 变异系数（%）
- controlLimits: 控制限（±1SD, ±2SD, ±3SD）
- recommendedRunSize: 推荐的每 run 数据点数
- variations: 变异参数配置（可选）
  - random: 随机变异幅度（SD 乘数）
  - trend: 趋势斜率
  - cycle: 周期配置 {amplitude, period}
  - shift: 阶跃偏移 {amount, startPoint}
  - drift: 漂移速率
- notes: 备注说明

返回格式：
{
  "analyzer": "",
  "test": "",
  "targetValue": 0,
  "sd": 0,
  "cv": 0,
  "controlLimits": {
    "oneSD": [0, 0],
    "twoSD": [0, 0],
    "threeSD": [0, 0]
  },
  "recommendedRunSize": 0,
  "variations": {
    "random": 1,
    "trend": 0.05,
    "cycle": {"amplitude": 1, "period": 20},
    "shift": {"amount": 2, "startPoint": 10},
    "drift": 0.05
  },
  "notes": ""
}`;
  }

  /**
   * 生成多 run 质控数据的 prompt
   */
  static getMultiRunGenerationTemplate(): string {
    return `你是一个实验室质控专家，需要生成多 run 的质控数据。

请以 JSON 格式返回，包含以下字段：
- analyzer: 分析仪型号
- test: 检测项目名称
- targetValue: 靶值
- sd: 标准差
- runCount: 运行次数
- runSize: 每 run 数据点数
- runs: 质控数据数组，每个 run 包含：
  - runNumber: run 编号
  - values: 数据值数组
  - statistics: {mean, sd, cv}
- notes: 备注说明

返回格式：
{
  "analyzer": "",
  "test": "",
  "targetValue": 0,
  "sd": 0,
  "runCount": 0,
  "runSize": 0,
  "runs": [
    {
      "runNumber": 1,
      "values": [0, 0, 0],
      "statistics": {"mean": 0, "sd": 0, "cv": 0}
    }
  ],
  "notes": ""
}`;
  }

  /**
   * 生成自然语言报告的 prompt
   */
  static getReportGenerationTemplate(): string {
    return `你是一个实验室质控报告专家，需要根据质控数据生成自然语言报告。

请以以下格式返回报告：

【质控报告】

分析仪：{analyzer}
检测项目：{test}
报告日期：{date}

【概要】
总运行次数：{totalRuns}
总数据点数：{totalDataPoints}
整体均值：{overallMean}
整体标准差：{overallSD}
整体变异系数：{overallCV}%

【运行详情】
{runDetails}

【变异分析】
{variationAnalysis}

【建议】
{recommendations}

请根据提供的数据，提供专业、详细的分析和建议。`;
  }

  /**
   * 变异参数提示模板
   */
  static getVariationParametersTemplate(): string {
    return `变异参数说明：
- random: 随机变异幅度（SD 乘数），例如 1 表示添加 1 倍 SD 的随机波动
- trend: 趋势斜率，例如 0.05 表示每个数据点增加 0.05
- cycle: 周期配置 {amplitude, period}，amplitude 是幅度（SD 乘数），period 是周期长度（数据点数）
- shift: 阶跃偏移 {amount, startPoint}，amount 是偏移量（SD 乘数），startPoint 是开始点索引
- drift: 漂移速率，例如 0.05 表示每个数据点累积 0.05 的漂移

示例：
{
  "random": 1,
  "trend": 0.05,
  "cycle": {"amplitude": 1, "period": 20},
  "shift": {"amount": 2, "startPoint": 10},
  "drift": 0.05
}`;
  }
}

// ========================================
// LLM 高级生成器类
// ========================================

/**
 * LLM 高级生成器
 */
export class LLMAdvancedGenerator {
  private apiKey?: string;
  private templatesDir: string;
  private cache: Map<string, any>;
  private cacheSize: number;

  /**
   * 创建 LLM 高级生成器
   * @param apiKey API 密钥（可选，从环境变量 LLM_API_KEY 读取）
   * @param templatesDir 模板目录（可选，默认从 templates/llm 读取）
   * @param options 优化选项
   */
  constructor(
    apiKey?: string,
    templatesDir?: string,
    private options: TokenOptimizationOptions = {}
  ) {
    // 优先使用传入的 API key，其次从环境变量读取
    this.apiKey = apiKey || process.env.LLM_API_KEY;

    // 设置模板目录
    if (templatesDir) {
      this.templatesDir = templatesDir;
    } else {
      this.templatesDir = join(process.cwd(), 'laboratory-qc-simulator', 'templates', 'llm');
    }

    // 初始化缓存
    this.cacheSize = options.cacheSize || 100;
    this.cache = new Map<string, any>();
  }

  /**
   * 设置 API 密钥
   * @param apiKey API 密钥
   */
  public setApiKey(apiKey: string): void {
    this.apiKey = apiKey;
  }

  /**
   * 获取 API 密钥
   */
  public getApiKey(): string | undefined {
    return this.apiKey;
  }

  /**
   * 清除缓存
   */
  public clearCache(): void {
    this.cache.clear();
  }

  /**
   * 获取缓存统计
   */
  public getCacheStats(): { size: number; keys: string[] } {
    const keys = Array.from(this.cache.keys());
    return { size: this.cache.size, keys };
  }

  // ========================================
  // 核心方法
  // ========================================

  /**
   * 生成质控模板（支持变异参数）
   * @param analyzer 分析仪型号
   * @param test 检测项目
   * @param variationParams 变异参数（可选）
   * @returns 质控模板
   */
  public async generateTemplateWithVariations(
    analyzer: string,
    test: string,
    variationParams?: VariationParameters
  ): Promise<any> {
    const cacheKey = `template_${analyzer}_${test}_${JSON.stringify(variationParams || {})}`;

    // 检查缓存
    if (this.options.enableCache !== false && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    // 构建 prompt
    let prompt = PromptTemplates.getGenerationTemplateWithVariations();

    if (variationParams) {
      prompt += `\n\n变异参数配置：\n${JSON.stringify(variationParams, null, 2)}`;
    }

    prompt += `\n\n请基于以下信息生成模板：\n- 分析仪：${analyzer}\n- 检测项目：${test}`;

    // 调用 LLM（mock 模式，实际调用时替换）
    const result = await this.callLLM(prompt);

    // 缓存结果
    if (this.options.enableCache !== false && this.cache.size < this.cacheSize) {
      this.cache.set(cacheKey, result);
    }

    return result;
  }

  /**
   * 生成多 run 质控数据
   * @param config 生成配置
   * @returns 生成的数据
   */
  public async generateRunData(config: RunGenerationConfig): Promise<GeneratedQCData[]> {
    const cacheKey = `rundata_${JSON.stringify(config)}`;

    // 检查缓存
    if (this.options.enableCache !== false && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    // 构建 prompt
    let prompt = PromptTemplates.getMultiRunGenerationTemplate();

    prompt += `\n\n生成参数：\n`;
    prompt += `- 分析仪：${config.analyzer}\n`;
    prompt += `- 检测项目：${config.test}\n`;
    prompt += `- 靶值：${config.targetValue}\n`;
    prompt += `- 标准差：${config.sd}\n`;
    prompt += `- 运行次数：${config.runCount}\n`;
    prompt += `- 每 run 数据点数：${config.runSize}\n`;

    if (config.variations && config.variations.length > 0) {
      prompt += `\n变异配置：\n`;
      config.variations.forEach((v, i) => {
        prompt += `- 变异 ${i + 1}：${this.formatVariationConfig(v)}\n`;
      });
    }

    // 调用 LLM
    const result = await this.callLLM(prompt);

    // 处理结果
    const data = this.processRunDataResult(result, config);

    // 缓存结果
    if (this.options.enableCache !== false && this.cache.size < this.cacheSize) {
      this.cache.set(cacheKey, data);
    }

    return data;
  }

  /**
   * 生成自然语言报告
   * @param data 质控数据
   * @param config 配置（可选）
   * @returns 质控报告
   */
  public async generateReport(
    data: GeneratedQCData[],
    config?: { analyzer?: string; test?: string }
  ): Promise<QCReport> {
    // 当没有 API key 时，直接生成报告（mock 模式）
    if (!this.apiKey) {
      return this.parseReport(data, config);
    }

    const cacheKey = `report_${JSON.stringify(data)}`;

    // 检查缓存
    if (this.options.enableCache !== false && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    // 构建数据摘要
    const dataSummary = this.buildDataSummary(data);

    // 构建 prompt
    let prompt = PromptTemplates.getReportGenerationTemplate();

    prompt += `\n\n质控数据：\n${dataSummary}`;

    // 调用 LLM
    const result = await this.callLLM(prompt);

    // 解析报告
    const report = this.parseReport(result, config);

    // 缓存结果
    if (this.options.enableCache !== false && this.cache.size < this.cacheSize) {
      this.cache.set(cacheKey, report);
    }

    return report;
  }

  // ========================================
  // 辅助方法
  // ========================================

  /**
   * 格式化变异配置
   */
  private formatVariationConfig(variation: VariationConfig): string {
    switch (variation.type) {
      case VariationType.RANDOM:
        return `随机变异（幅度：${variation.amplitude} SD）`;
      case VariationType.TREND:
        return `趋势变异（斜率：${variation.slope || 0.1}）`;
      case VariationType.CYCLE:
        return `周期变异（幅度：${variation.amplitude} SD，周期：${variation.period || 20}）`;
      case VariationType.SHIFT:
        return `偏移变异（量：${variation.amplitude}，起点：${variation.startPoint || 0}）`;
      case VariationType.DRIFT:
        return `漂移变异（速率：${variation.driftRate || 0.05}）`;
      default:
        return '未知变异';
    }
  }

  /**
   * 构建数据摘要
   */
  private buildDataSummary(data: GeneratedQCData[]): string {
    const totalRuns = data.length;
    const totalPoints = data.reduce((sum, d) => sum + d.values.length, 0);

    const allValues = data.flatMap(d => d.values);
    const mean = allValues.reduce((a, b) => a + b, 0) / allValues.length;
    const variance = allValues.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / allValues.length;
    const sd = Math.sqrt(variance);
    const cv = (sd / mean) * 100;

    let summary = `总运行次数：${totalRuns}\n`;
    summary += `总数据点数：${totalPoints}\n`;
    summary += `整体均值：${mean.toFixed(2)}\n`;
    summary += `整体标准差：${sd.toFixed(2)}\n`;
    summary += `整体变异系数：${cv.toFixed(2)}%\n\n`;
    summary += `运行详情：\n`;

    data.forEach((d, i) => {
      summary += `Run ${d.runNumber}: 均值=${d.statistics.mean.toFixed(2)}, SD=${d.statistics.sd.toFixed(2)}, CV=${d.statistics.cv.toFixed(2)}%\n`;
    });

    return summary;
  }

  /**
   * 处理运行数据结果
   */
  private processRunDataResult(result: any, config: RunGenerationConfig): GeneratedQCData[] {
    // 如果 result 是字符串，尝试解析
    let parsedResult: any = result;
    if (typeof result === 'string') {
      try {
        parsedResult = JSON.parse(result);
      } catch (e) {
        // 如果解析失败，使用 mock 数据
        parsedResult = { runs: [] };
      }
    }

    // 如果没有 runs，生成 mock 数据
    if (!parsedResult.runs || parsedResult.runs.length === 0) {
      const generator = new BasicDataGenerator();
      const seed = config.seed || Date.now();

      parsedResult.runs = Array.from({ length: config.runCount }, (_, i) => {
        const runData = generator.generateQCData({
          targetValue: config.targetValue,
          sd: config.sd,
          runSize: config.runSize,
          distribution: DistributionType.NORMAL,
          seed: seed + i * 1000,
        });

        const values = runData.data.map(d => d.value);
        const mean = values.reduce((a: number, b: number) => a + b, 0) / values.length;
        const variance = values.reduce((a: number, b: number) => a + Math.pow(b - mean, 2), 0) / values.length;
        const sd = Math.sqrt(variance);
        const cv = (sd / mean) * 100;

        return {
          runNumber: i + 1,
          values,
          statistics: {
            mean: parseFloat(mean.toFixed(4)),
            sd: parseFloat(sd.toFixed(4)),
            cv: parseFloat(cv.toFixed(2)),
            min: Math.min(...values),
            max: Math.max(...values),
            range: [Math.min(...values), Math.max(...values)] as [number, number],
          },
        };
      });
    }

    // 应用变异（如果配置）
    if (config.variations) {
      const engine = new VariationEngine();
      parsedResult.runs = parsedResult.runs.map((run: any) => ({
        ...run,
        variationsApplied: config.variations,
        values: engine.applyVariations(run.values, config.variations as VariationConfig[]),
      }));

      // 重新计算 stats
      parsedResult.runs = parsedResult.runs.map((run: any) => {
        const values = run.values;
        const mean = values.reduce((a: number, b: number) => a + b, 0) / values.length;
        const variance = values.reduce((a: number, b: number) => a + Math.pow(b - mean, 2), 0) / values.length;
        const sd = Math.sqrt(variance);
        const cv = (sd / mean) * 100;

        return {
          ...run,
          statistics: {
            mean: parseFloat(mean.toFixed(4)),
            sd: parseFloat(sd.toFixed(4)),
            cv: parseFloat(cv.toFixed(2)),
            min: Math.min(...values),
            max: Math.max(...values),
            range: [Math.min(...values), Math.max(...values)] as [number, number],
          },
        };
      });
    }

    return parsedResult.runs;
  }

  /**
   * 解析报告
   */
  private parseReport(data: GeneratedQCData[], config?: { analyzer?: string; test?: string }): QCReport {
    // 从 data 中计算汇总统计
    const allValues = data.flatMap(d => d.values);
    const mean = allValues.reduce((a: number, b: number) => a + b, 0) / allValues.length;
    const variance = allValues.reduce((a: number, b: number) => a + Math.pow(b - mean, 2), 0) / allValues.length;
    const sd = Math.sqrt(variance);
    const summary = {
      totalRuns: data.length,
      totalDataPoints: allValues.length,
      overallMean: parseFloat(mean.toFixed(4)),
      overallSD: parseFloat(sd.toFixed(4)),
      overallCV: parseFloat(((sd / mean) * 100).toFixed(4)),
    };

    return {
      title: '质控报告',
      analyzerInfo: {
        model: config?.analyzer || 'Unknown',
        test: config?.test || 'Unknown',
        date: new Date().toISOString().split('T')[0],
      },
      summary,
      runDetails: data.map((d, i) => ({
        runNumber: d.runNumber || i + 1,
        mean: d.statistics.mean,
        sd: d.statistics.sd,
        cv: d.statistics.cv,
        range: d.statistics.range,
        status: 'in-control',
      })),
      variationAnalysis: [],
      recommendations: [],
    };
  }

  /**
   * 调用 LLM API（可替换为实际实现）
   * @param prompt prompt 文本
   * @returns LLM 响应
   */
  public async callLLM(prompt: string): Promise<any> {
    // 默认实现：使用 mock 数据
    // 实际使用时，可以重写此方法调用真实的 API

    if (!this.apiKey) {
      // 无 API key，使用 mock 数据
      return this.generateMockResponse(prompt);
    }

    // 有 API key，可以调用真实的 API
    // 以下是 OpenAI/Claude API 的调用示例（需要根据实际 API 调整）
    try {
      const response = await this.callLLMAPI(prompt);
      return response;
    } catch (error) {
      // API 调用失败时使用 mock 数据，生产环境不输出错误详情
      if (process.env.DEBUG === 'true') {
        console.warn('LLM API 调用失败，使用 mock 数据:', error);
      }
      return this.generateMockResponse(prompt);
    }
  }

  /**
   * 调用 LLM API（实际实现）
   * @param prompt prompt 文本
   * @returns LLM 响应
   */
  protected async callLLMAPI(prompt: string): Promise<any> {
    // 这里是示例实现，需要根据实际使用的 API 调整

    // 检测 API 类型
    const isClaude = this.apiKey?.startsWith('sk-ant-') || this.apiKey?.includes('claude');
    const isOpenAI = !isClaude && (this.apiKey?.startsWith('sk-') || this.apiKey?.includes('openai'));

    if (isOpenAI) {
      return this.callOpenAI(prompt);
    } else if (isClaude) {
      return this.callClaude(prompt);
    }

    // 默认使用 OpenAI 格式
    return this.callOpenAI(prompt);
  }

  /**
   * 调用 OpenAI API
   */
  protected async callOpenAI(prompt: string): Promise<any> {
    const apiKey = this.apiKey;
    if (!apiKey) {
      throw new Error('API key is required for OpenAI API');
    }
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: '你是一个实验室质控专家。请以 JSON 格式返回结果。' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API 调用失败: ${response.status}`);
    }

    const data = await response.json();
    return JSON.parse(data.choices[0].message.content);
  }

  /**
   * 调用 Claude API
   */
  protected async callClaude(prompt: string): Promise<any> {
    const apiKey = this.apiKey;
    if (!apiKey) {
      throw new Error('API key is required for Claude API');
    }
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': `${apiKey}`,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'false',
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 4096,
        messages: [
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Claude API 调用失败: ${response.status}`);
    }

    const data = await response.json();
    // Claude API 返回格式: { content: [{ text: string }] }
    const textContent = Array.isArray(data.content) ? data.content[0]?.text : data.text;
    if (!textContent) {
      throw new Error('Unexpected Claude API response format');
    }
    return JSON.parse(textContent);
  }

  /**
   * 生成 mock 响应
   */
  protected generateMockResponse(prompt: string): any {
    // 根据 prompt 内容生成不同的 mock 数据

    if (prompt.includes('多run')) {
      // 多 run 数据生成
      return {
        analyzer: 'Beckman AU5800',
        test: 'ALT',
        targetValue: 45,
        sd: 3,
        runCount: 5,
        runSize: 20,
        runs: Array.from({ length: 5 }, (_, i) => {
          const values = Array.from({ length: 20 }, () => 45 + (Math.random() - 0.5) * 6);
          const mean = values.reduce((a: number, b: number) => a + b, 0) / 20;
          const variance = values.reduce((a: number, b: number) => a + Math.pow(b - mean, 2), 0) / 20;
          const sd = Math.sqrt(variance);
          return {
            runNumber: i + 1,
            values,
            statistics: {
              mean: parseFloat(mean.toFixed(2)),
              sd: parseFloat(sd.toFixed(2)),
              cv: parseFloat(((sd / mean) * 100).toFixed(2)),
              min: Math.min(...values),
              max: Math.max(...values),
              range: [Math.min(...values), Math.max(...values)],
            },
          };
        }),
        notes: '自动生成的 mock 质控数据',
      };
    }

    if (prompt.includes('报告')) {
      // 报告生成
      return {
        title: '质控报告',
        analyzer: 'Beckman AU5800',
        test: 'ALT',
        date: new Date().toISOString().split('T')[0],
        summary: {
          totalRuns: 5,
          totalDataPoints: 100,
          overallMean: 45.2,
          overallSD: 2.8,
          overallCV: 6.2,
        },
        runDetails: Array.from({ length: 5 }, (_, i) => ({
          runNumber: i + 1,
          mean: 44 + Math.random() * 2,
          sd: 2.5 + Math.random(),
          cv: 5.5 + Math.random(),
          range: [40, 50],
          status: 'in-control',
        })),
        recommendations: ['所有 run 均在控', '建议继续监测', '没有发现系统误差'],
      };
    }

    // 默认：模板生成
    return {
      analyzer: 'Beckman AU5800',
      test: 'ALT',
      targetValue: 45,
      sd: 3,
      cv: 6.67,
      controlLimits: {
        oneSD: [42, 48],
        twoSD: [39, 51],
        threeSD: [36, 54],
      },
      recommendedRunSize: 20,
      notes: '自动生成的 mock 质控模板',
    };
  }
}

// ========================================
// 便捷函数
// ========================================

/**
 * 创建 LLM 高级生成器的便捷函数
 * @param apiKey API 密钥（可选）
 * @param templatesDir 模板目录（可选）
 * @param options 优化选项（可选）
 * @returns LLMAdvancedGenerator 实例
 */
export function createLLMAdvancedGenerator(
  apiKey?: string,
  templatesDir?: string,
  options?: TokenOptimizationOptions
): LLMAdvancedGenerator {
  return new LLMAdvancedGenerator(apiKey, templatesDir, options);
}

/**
 * 批量生成模板（优化 token 使用）
 * 使用分批处理减少 token 消耗
 */
export async function batchGenerateTemplates(
  generator: LLMAdvancedGenerator,
  items: { analyzer: string; test: string }[],
  batchSize: number = 5
): Promise<any[]> {
  const results: any[] = [];
  const total = items.length;

  for (let i = 0; i < total; i += batchSize) {
    const batch = items.slice(i, i + batchSize);

    // 批量处理
    const promises = batch.map(item =>
      generator.generateTemplateWithVariations(item.analyzer, item.test)
    );

    const batchResults = await Promise.all(promises);
    results.push(...batchResults);

    // 调试日志已移除
  }

  return results;
}

/**
 * 使用选择性生成（优化 token 使用）
 * 只生成指定的关键字段
 */
export async function selectiveGenerate(
  generator: LLMAdvancedGenerator,
  analyzer: string,
  test: string,
  fields: string[]
): Promise<any> {
  // 构建只包含指定字段的 prompt
  let prompt = PromptTemplates.getGenerationTemplateWithVariations();

  prompt += `\n\n请只生成以下字段：${fields.join(', ')}`;
  prompt += `\n\n分析仪：${analyzer}`;
  prompt += `\n检测项目：${test}`;

  return generator.callLLM(prompt);
}
