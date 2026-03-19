/**
 * LLM Template Generator - LLM 质控模板生成器
 *
 * 集成 LLM API，根据用户输入的分析仪型号、检测项目，
 * 生成初始质控数据模板（包含靶值、SD、控制限等）。
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';

/**
 * 分析仪信息
 */
export interface AnalyzerInfo {
  model: string;
  manufacturer: string;
  testCategories: string[];
  typicalMaxTestCount: number;
}

/**
 * 检测项目配置
 */
export interface TestConfig {
  name: string;
  specimen: string;
  method: string;
  unit: string;
  typicalRange: {
    min: number;
    max: number;
  };
}

/**
 * 质控模板配置
 */
export interface QCProductionTemplate {
  analyzer: AnalyzerInfo;
  test: TestConfig;
  controlLevels: {
    level1: {
      name: string;
      target: number;
      sd: number;
      cv: number;
      range: [number, number];
    };
    level2: {
      name: string;
      target: number;
      sd: number;
      cv: number;
      range: [number, number];
    };
    level3?: {
      name: string;
      target: number;
      sd: number;
      cv: number;
      range: [number, number];
    };
  };
  recommendedRunSize: number;
  monitoringFrequency: string;
  notes?: string;
}

/**
 * LLM 生成器接口
 */
export interface LLMGenerator {
  /**
   * 根据分析仪和检测项目生成质控模板
   * @param analyzer 分析仪型号
   * @param test 检测项目
   * @returns 质控模板
   */
  generateTemplate(analyzer: string, test: string): Promise<QCProductionTemplate>;

  /**
   * 批量生成多个模板
   * @param analyzers 分析仪列表
   * @param tests 检测项目列表
   * @returns 模板数组
   */
  generateBatchTemplates(
    analyzers: string[],
    tests: string[]
  ): Promise<QCProductionTemplate[]>;

  /**
   * 从模板文件加载预设模板
   * @param fileName 模板文件名
   * @returns 质控模板
   */
  loadTemplate(fileName: string): QCProductionTemplate;

  /**
   * 保存模板到文件
   * @param template 质控模板
   * @param fileName 文件名（可选）
   */
  saveTemplate(template: QCProductionTemplate, fileName?: string): void;
}

/**
 * LLM Template Generator 主类
 */
export class LLMTemplateGenerator implements LLMGenerator {
  private apiKey?: string;
  private cache: Map<string, QCProductionTemplate> = new Map();
  private templatesDir: string;

  /**
   * 创建 LLM 模板生成器
   * @param apiKey API 密钥（可选，从环境变量 LLM_API_KEY 读取）
   * @param templatesDir 模板目录（可选，默认从 templates/llm 读取）
   */
  constructor(apiKey?: string, templatesDir?: string) {
    // 优先使用传入的 API key，其次从环境变量读取
    this.apiKey = apiKey || process.env.LLM_API_KEY;

    // 设置模板目录
    if (templatesDir) {
      this.templatesDir = templatesDir;
    } else {
      // 尝试从项目根目录的 templates/llm 读取
      // 使用相对路径，假设运行时工作目录正确
      this.templatesDir = join(process.cwd(), 'laboratory-qc-simulator', 'templates', 'llm');
    }
  }

  /**
   * 设置 API 密钥
   * @param apiKey API 密钥
   */
  public setApiKey(apiKey: string): void {
    this.apiKey = apiKey;
  }

  /**
   * 生成质控模板（使用 mock 数据模式）
   * 当没有 API key 时，使用基于规则的模板生成方式
   * @param analyzer 分析仪型号
   * @param test 检测项目
   * @returns 质控模板
   */
  public async generateTemplate(
    analyzer: string,
    test: string
  ): Promise<QCProductionTemplate> {
    const cacheKey = `${analyzer.toLowerCase()}_${test.toLowerCase()}`;

    // 检查缓存
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    let template: QCProductionTemplate;

    // 优先从文件加载预设模板
    const templateFile = this.findTemplateFile(analyzer, test);
    if (templateFile && existsSync(templateFile)) {
      try {
        const content = readFileSync(templateFile, 'utf-8');
        const loadedTemplate = JSON.parse(content) as QCProductionTemplate;
        this.cache.set(cacheKey, loadedTemplate);
        return loadedTemplate;
      } catch (e) {
        // 模板加载失败时使用规则生成，生产环境不输出错误详情
        if (process.env.DEBUG === 'true') {
          console.warn(`Failed to load template from ${templateFile}: ${e}`);
        }
      }
    }

    // 使用基于规则的模板生成（无需 API）
    template = this.generateTemplateRules(analyzer, test);

    // 缓存模板
    this.cache.set(cacheKey, template);

    return template;
  }

  /**
   * 根据规则生成模板（无需 API 调用）
   * @param analyzer 分析仪型号
   * @param test 检测项目
   * @returns 质控模板
   */
  private generateTemplateRules(
    analyzer: string,
    test: string
  ): QCProductionTemplate {
    const analyzerLower = analyzer.toLowerCase();
    const testLower = test.toLowerCase();

    // 识别分析仪制造商
    let manufacturer = 'Unknown';
    if (analyzerLower.includes('beckman') || analyzerLower.includes('au')) {
      manufacturer = 'Beckman Coulter';
    } else if (analyzerLower.includes('roche') || analyzerLower.includes('cobas')) {
      manufacturer = 'Roche Diagnostics';
    } else if (analyzerLower.includes('siemens') || analyzerLower.includes('advia')) {
      manufacturer = 'Siemens Healthineers';
    } else if (analyzerLower.includes('hud')) {
      manufacturer = 'Hudson';
    }

    // 分析仪基本信息
    const analyzerInfo: AnalyzerInfo = {
      model: analyzer,
      manufacturer,
      testCategories: ['Clinical Chemistry'],
      typicalMaxTestCount: 200,
    };

    // 基于检测项目的典型值
    const testConfig = this.getTestConfig(test);

    // 生成控制水平
    const controlLevels = this.generateControlLevels(testConfig);

    return {
      analyzer: analyzerInfo,
      test: testConfig,
      controlLevels,
      recommendedRunSize: 20,
      monitoringFrequency: 'Daily',
      notes: `自动生成的 ${test} 质控模板。请根据实际实验数据调整靶值和SD。`,
    };
  }

  /**
   * 获取检测项目配置
   * @param test 检测项目名称
   * @returns 检测项目配置
   */
  private getTestConfig(test: string): TestConfig {
    const testLower = test.toLowerCase();

    const typicalConfigs: Record<string, TestConfig> = {
      alt: {
        name: 'ALT (丙氨酸氨基转移酶)',
        specimen: '血清',
        method: '速率法',
        unit: 'U/L',
        typicalRange: { min: 7, max: 56 },
      },
      ast: {
        name: 'AST (天门冬氨酸氨基转移酶)',
        specimen: '血清',
        method: '速率法',
        unit: 'U/L',
        typicalRange: { min: 15, max: 40 },
      },
      alp: {
        name: 'ALP (碱性磷酸酶)',
        specimen: '血清',
        method: '速率法',
        unit: 'U/L',
        typicalRange: { min: 40, max: 150 },
      },
      ggt: {
        name: 'GGT (γ-谷氨酰转肽酶)',
        specimen: '血清',
        method: '速率法',
        unit: 'U/L',
        typicalRange: { min: 9, max: 64 },
      },
      tbil: {
        name: 'TBIL (总胆红素)',
        specimen: '血清',
        method: '重氮法',
        unit: 'μmol/L',
        typicalRange: { min: 3.4, max: 20.5 },
      },
      dbil: {
        name: 'DBIL (直接胆红素)',
        specimen: '血清',
        method: '重氮法',
        unit: 'μmol/L',
        typicalRange: { min: 0, max: 6.8 },
      },
      tp: {
        name: 'TP (总蛋白)',
        specimen: '血清',
        method: '双缩脲法',
        unit: 'g/L',
        typicalRange: { min: 60, max: 80 },
      },
      alb: {
        name: 'ALB (白蛋白)',
        specimen: '血清',
        method: '溴甲酚绿法',
        unit: 'g/L',
        typicalRange: { min: 35, max: 55 },
      },
      glu: {
        name: 'GLU (葡萄糖)',
        specimen: '血清/血浆',
        method: '葡萄糖氧化酶法',
        unit: 'mmol/L',
        typicalRange: { min: 3.9, max: 6.1 },
      },
      crea: {
        name: 'CREA (肌酐)',
        specimen: '血清',
        method: '酶法',
        unit: 'μmol/L',
        typicalRange: { min: 53, max: 106 },
      },
      urea: {
        name: 'UREA (尿素)',
        specimen: '血清',
        method: '脲酶法',
        unit: 'mmol/L',
        typicalRange: { min: 2.5, max: 7.5 },
      },
      ua: {
        name: 'UA (尿酸)',
        specimen: '血清',
        method: '酶法',
        unit: 'μmol/L',
        typicalRange: { min: 200, max: 420 },
      },
      cho: {
        name: 'CHO (总胆固醇)',
        specimen: '血清',
        method: '酶法',
        unit: 'mmol/L',
        typicalRange: { min: 3.1, max: 5.2 },
      },
      tg: {
        name: 'TG (甘油三酯)',
        specimen: '血清',
        method: '酶法',
        unit: 'mmol/L',
        typicalRange: { min: 0.45, max: 1.7 },
      },
      hdl: {
        name: 'HDL (高密度脂蛋白)',
        specimen: '血清',
        method: '酶法',
        unit: 'mmol/L',
        typicalRange: { min: 1.0, max: 1.6 },
      },
      ldl: {
        name: 'LDL (低密度脂蛋白)',
        specimen: '血清',
        method: '酶法',
        unit: 'mmol/L',
        typicalRange: { min: 0, max: 3.4 },
      },
    };

    // 查找匹配的检测项目
    for (const [key, config] of Object.entries(typicalConfigs)) {
      if (testLower.includes(key)) {
        return config;
      }
    }

    // 默认配置
    return {
      name: test,
      specimen: '血清',
      method: '速率法',
      unit: 'U/L',
      typicalRange: { min: 10, max: 100 },
    };
  }

  /**
   * 生成控制水平
   * @param testConfig 检测项目配置
   * @returns 控制水平配置
   */
  private generateControlLevels(
    testConfig: TestConfig
  ): QCProductionTemplate['controlLevels'] {
    const { typicalRange } = testConfig;
    const range = typicalRange.max - typicalRange.min;

    // Level 1 - 低浓度（靶值约为典型范围下限 + 1/4 range）
    const level1Target = typicalRange.min + range * 0.25;
    const level1SD = level1Target * 0.05; // CV ~5%
    const level1Range: [number, number] = [
      level1Target - 2 * level1SD,
      level1Target + 2 * level1SD,
    ];

    // Level 2 - 中浓度（靶值约为典型范围中点）
    const level2Target = (typicalRange.min + typicalRange.max) / 2;
    const level2SD = level2Target * 0.03; // CV ~3%
    const level2Range: [number, number] = [
      level2Target - 2 * level2SD,
      level2Target + 2 * level2SD,
    ];

    // Level 3 - 高浓度（可选）
    const level3Target = typicalRange.max - range * 0.25;
    const level3SD = level3Target * 0.04; // CV ~4%
    const level3Range: [number, number] = [
      level3Target - 2 * level3SD,
      level3Target + 2 * level3SD,
    ];

    return {
      level1: {
        name: 'Level 1 (低浓度)',
        target: Math.round(level1Target * 100) / 100,
        sd: Math.round(level1SD * 100) / 100,
        cv: 5,
        range: [Math.round(level1Range[0] * 100) / 100, Math.round(level1Range[1] * 100) / 100],
      },
      level2: {
        name: 'Level 2 (中浓度)',
        target: Math.round(level2Target * 100) / 100,
        sd: Math.round(level2SD * 100) / 100,
        cv: 3,
        range: [Math.round(level2Range[0] * 100) / 100, Math.round(level2Range[1] * 100) / 100],
      },
      level3: {
        name: 'Level 3 (高浓度)',
        target: Math.round(level3Target * 100) / 100,
        sd: Math.round(level3SD * 100) / 100,
        cv: 4,
        range: [Math.round(level3Range[0] * 100) / 100, Math.round(level3Range[1] * 100) / 100],
      },
    };
  }

  /**
   * 查找预设模板文件
   * @param analyzer 分析仪型号
   * @param test 检测项目
   * @returns 模板文件路径（如果找到）
   */
  private findTemplateFile(analyzer: string, test: string): string | null {
    const analyzerLower = analyzer.toLowerCase().replace(/\s+/g, '_');
    const testLower = test.toLowerCase().replace(/\s+/g, '_');

    const possibleFiles = [
      join(this.templatesDir, `${analyzerLower}_${testLower}.json`),
      join(this.templatesDir, `${analyzerLower}.json`),
      join(this.templatesDir, `${testLower}.json`),
    ];

    for (const file of possibleFiles) {
      if (existsSync(file)) {
        return file;
      }
    }

    return null;
  }

  /**
   * 批量生成模板
   * @param analyzers 分析仪列表
   * @param tests 检测项目列表
   * @returns 模板数组
   */
  public async generateBatchTemplates(
    analyzers: string[],
    tests: string[]
  ): Promise<QCProductionTemplate[]> {
    const templates: QCProductionTemplate[] = [];

    for (const analyzer of analyzers) {
      for (const test of tests) {
        const template = await this.generateTemplate(analyzer, test);
        templates.push(template);
      }
    }

    return templates;
  }

  /**
   * 从文件加载模板
   * @param fileName 模板文件名
   * @returns 质控模板
   */
  public loadTemplate(fileName: string): QCProductionTemplate {
    const filePath = join(this.templatesDir, fileName);
    if (!existsSync(filePath)) {
      throw new Error(`Template file not found: ${filePath}`);
    }

    const content = readFileSync(filePath, 'utf-8');
    const template = JSON.parse(content) as QCProductionTemplate;

    return template;
  }

  /**
   * 保存模板到文件
   * @param template 质控模板
   * @param fileName 文件名（可选，自动生成）
   */
  public saveTemplate(template: QCProductionTemplate, fileName?: string): void {
    // 确保模板目录存在
    if (!existsSync(this.templatesDir)) {
      import('fs').then(({ mkdirSync }) => {
        mkdirSync(this.templatesDir, { recursive: true });
      });
    }

    // 生成文件名
    let name = fileName;
    if (!name) {
      const analyzerName = template.analyzer.model.replace(/\s+/g, '_');
      const testName = template.test.name.split('(')[0].trim().replace(/\s+/g, '_');
      name = `${analyzerName}_${testName}.json`;
    }

    const filePath = join(this.templatesDir, name);
    writeFileSync(filePath, JSON.stringify(template, null, 2), 'utf-8');
  }

  /**
   * 清除缓存
   */
  public clearCache(): void {
    this.cache.clear();
  }

  /**
   * 获取缓存统计
   * @returns 缓存统计信息
   */
  public getCacheStats(): { size: number; keys: string[] } {
    const keys = Array.from(this.cache.keys());
    return {
      size: this.cache.size,
      keys,
    };
  }
}

/**
 * 创建 LLM 模板生成器的便捷函数
 * @param apiKey API 密钥（可选）
 * @param templatesDir 模板目录（可选）
 * @returns LLMTemplateGenerator 实例
 */
export function createLLMTemplateGenerator(
  apiKey?: string,
  templatesDir?: string
): LLMTemplateGenerator {
  return new LLMTemplateGenerator(apiKey, templatesDir);
}

// =================================延期的高级功能移至 LLMAdvancedGenerator.ts================================== \\
// 此文件保留了基础的模板生成功能
// 高级功能（变异参数、多 run 数据、报告生成）已迁移到 LLMAdvancedGenerator.ts
