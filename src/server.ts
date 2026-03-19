/**
 * Laboratory QC Simulator - Web API Server
 *
 * 使用 Express 框架创建 REST API，提供质控数据生成、规则检测、导出等功能
 */

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { z } from 'zod';
import { BasicDataGenerator } from './generators/BasicDataGenerator';
import { VariationEngine, VariationType, VariationConfig } from './generators/VariationEngine';
import { WestgardRuleType, createControlLimits, checkAllRules, RuleDetectionResult, QCStatus } from './rules/WestgardRules';
import { LLMTemplateGenerator, createLLMTemplateGenerator, QCProductionTemplate } from './generators/LLMTemplateGenerator';
import {
  LLMAdvancedGenerator,
  createLLMAdvancedGenerator,
  RunGenerationConfig,
  GeneratedQCData,
  QCReport
} from './generators/LLMAdvancedGenerator';
import { DistributionType } from './generators/BasicDataGenerator';
import { readFileSync, existsSync, readdirSync, writeFile } from 'fs';
import { join, dirname } from 'path';
import { exportApiDataToCSV, exportApiDataToExcel } from './utils/Export';
import { globalConfig } from './config/ConfigManager';
import { configValidator } from './config/ConfigValidator';
import { AppConfig, PartialConfig } from './config/ConfigTypes';
import { ruleDiagnostics } from './utils/RuleDiagnostics';
import { envValidator, checkEnvironment } from './utils/EnvValidator';

// 创建 Express 应用
const app = express();
const PORT = process.env.PORT || 3000;
const API_PREFIX = '/api';

/**
 * 启动应用前检查环境变量
 */
function checkEnvBeforeStart() {
  console.log('正在检查环境变量配置...');
  const isEnvValid = checkEnvironment();

  if (!isEnvValid) {
    console.error('\n环境变量检查失败，应用无法启动。');
    console.error('请编辑 .env 文件修正错误后重新启动。');
    process.exit(1);
  }

  console.log('环境变量检查通过。\n');
}

// 中间件
app.use(cors());
app.use(express.json());

// 验证中间件 - 捕获 JSON 解析错误
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof SyntaxError && err.message.includes('JSON')) {
    return res.status(400).json({ error: 'Invalid JSON in request body' });
  }
  next(err);
});

// ==================== Zod Schema 定义 ====================

// Generate API 请求 Schema
const GenerateRequestSchema = z.object({
  analyzer: z.string().optional().default('Beckman AU5800'),
  test: z.string().optional().default('ALT'),
  targetValue: z.number().optional(),
  sd: z.number().optional(),
  cv: z.number().optional(),
  runSize: z.number().optional().default(20),
  distribution: z.enum(['normal', 'uniform', 'triangular']).optional().default('normal'),
  variations: z.array(
    z.object({
      type: z.enum([
        VariationType.RANDOM,
        VariationType.TREND,
        VariationType.CYCLE,
        VariationType.SHIFT,
        VariationType.DRIFT,
      ]),
      parameters: z.record(z.any()).optional(),
    })
  ).optional(),
});

// Generate API 响应 Schema
const GenerateResponseSchema = z.object({
  success: z.boolean(),
  data: z.array(
    z.object({
      runNumber: z.number(),
      values: z.array(z.number()),
      mean: z.number(),
      sd: z.number(),
      cv: z.number(),
    })
  ),
  metadata: z.object({
    analyzer: z.string(),
    test: z.string(),
    targetValue: z.number(),
    sd: z.number(),
    runSize: z.number(),
    distribution: z.string(),
  }),
});

// Detect API 请求 Schema
const DetectRequestSchema = z.object({
  data: z.array(z.number()),
  mean: z.number(),
  sd: z.number(),
});

// Detect API 响应 Schema
const DetectResponseSchema = z.object({
  success: z.boolean(),
  status: z.string(),
  anyViolations: z.boolean(),
  violationCount: z.number(),
  rules: z.array(
    z.object({
      rule: z.string(),
      passed: z.boolean(),
      violations: z.array(z.number()),
      message: z.string(),
    })
  ),
  lastRun: z.number(),
  controlLimits: z.object({
    mean: z.number(),
    sd: z.number(),
    limits: z.object({
      oneSD: z.tuple([z.number(), z.number()]),
      twoSD: z.tuple([z.number(), z.number()]),
      threeSD: z.tuple([z.number(), z.number()]),
    }),
  }),
});

// ==================== 辅助函数 ====================

/**
 * 将 Zod 验证的分布字符串转换为 DistributionType 枚举
 */
function parseDistribution(distribution: string): DistributionType {
  switch (distribution) {
    case 'normal':
      return DistributionType.NORMAL;
    case 'uniform':
      return DistributionType.UNIFORM;
    case 'triangular':
      return DistributionType.TRIANGULAR;
    default:
      return DistributionType.NORMAL;
  }
}

/**
 * 将 API 变异配置转换为 VariationConfig
 */
function parseVariationConfig(apiVariation: any): VariationConfig | null {
  if (!apiVariation || !apiVariation.type) {return null;}

  const base: VariationConfig = {
    type: apiVariation.type as VariationType,
    amplitude: 0, // 默认值，会在具体变异方法中覆盖
  };

  if (apiVariation.parameters) {
    if (apiVariation.parameters.amplitude !== undefined) {
      base.amplitude = apiVariation.parameters.amplitude;
    }
    if (apiVariation.parameters.startPoint !== undefined) {
      base.startPoint = apiVariation.parameters.startPoint;
    }
    if (apiVariation.parameters.period !== undefined) {
      base.period = apiVariation.parameters.period;
    }
    if (apiVariation.parameters.slope !== undefined) {
      base.slope = apiVariation.parameters.slope;
    }
    if (apiVariation.parameters.driftRate !== undefined) {
      base.driftRate = apiVariation.parameters.driftRate;
    }
  }

  return base;
}

// ==================== API 路由 ====================

/**
 * GET /api/health - 健康检查
 */
app.get(`${API_PREFIX}/health`, (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'Laboratory QC Simulator',
  });
});

/**
 * POST /api/generate - 生成质控数据
 * body: GenerateRequest
 * response: GenerateResponse
 */
app.post(`${API_PREFIX}/generate`, async (req: Request, res: Response) => {
  try {
    const result = GenerateRequestSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request body',
        details: result.error.format(),
      });
    }

    const { analyzer, test, targetValue, sd, cv, runSize, distribution, variations } = result.data;

    // 创建数据生成器
    const generator = new BasicDataGenerator();

    // 设置生成参数
    const finalTarget = targetValue;
    let finalSD = sd;

    if (cv !== undefined && cv > 0) {
      // 如果提供了 CV，计算 SD
      finalSD = (finalTarget || 100) * (cv / 100);
    }

    // 生成基础数据
    const seed = Date.now();
    const qcData = generator.generateQCData({
      targetValue: finalTarget || 100,
      sd: finalSD || 5,
      runSize,
      distribution: parseDistribution(distribution),
      seed,
    });

    // 提取数据值数组
    const baseValues = qcData.data.map((point) => point.value);

    // 应用变异（如果配置）
    let finalValues = [...baseValues];
    if (variations && variations.length > 0) {
      const variationEngine = new VariationEngine();
      const variationConfigs: VariationConfig[] = variations
        .map((v) => parseVariationConfig(v))
        .filter((v): v is VariationConfig => v !== null);

      if (variationConfigs.length > 0) {
        finalValues = variationEngine.applyVariations(finalValues, variationConfigs);
      }
    }

    // 计算统计数据
    const mean = finalValues.reduce((a, b) => a + b, 0) / finalValues.length;
    const variance = finalValues.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / finalValues.length;
    const finalSDValue = Math.sqrt(variance);
    const finalCV = (finalSDValue / mean) * 100;

    const response = {
      success: true,
      data: [
        {
          runNumber: 1,
          values: finalValues,
          mean,
          sd: finalSDValue,
          cv: finalCV,
        },
      ],
      metadata: {
        analyzer,
        test,
        targetValue: finalTarget || 100,
        sd: finalSDValue,
        runSize,
        distribution,
      },
    };

    res.json(response);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * POST /api/detect - 检测 Westgard 规则
 * body: DetectRequest
 * response: DetectResponse
 */
app.post(`${API_PREFIX}/detect`, (req: Request, res: Response) => {
  try {
    const result = DetectRequestSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request body',
        details: result.error.format(),
      });
    }

    const { data, mean, sd } = result.data;

    // 创建控制限
    const controlLimits = createControlLimits(mean, sd);

    // 检测所有规则
    const resultData = checkAllRules(data, controlLimits);

    // 转换规则结果
    const rules = resultData.rules.map((r) => ({
      rule: r.rule,
      passed: r.passed,
      violations: r.violations,
      message: r.message,
    }));

    // 生成诊断建议
    const diagnosticsResult = ruleDiagnostics.diagnoseFromStatus(
      resultData,
      data,
      { mean, sd },
      req.body.analyzer ? { analyzer: req.body.analyzer, test: req.body.test } : undefined
    );

    const response = {
      success: true,
      status: resultData.status,
      anyViolations: resultData.anyViolations,
      violationCount: resultData.violationCount,
      rules,
      diagnostics: diagnosticsResult.diagnostics,
      ruleAssociations: diagnosticsResult.ruleAssociations,
      summary: diagnosticsResult.summary,
      lastRun: resultData.lastRun,
      controlLimits: {
        mean: controlLimits.mean,
        sd: controlLimits.sd,
        limits: {
          oneSD: controlLimits.limits.oneSD,
          twoSD: controlLimits.limits.twoSD,
          threeSD: controlLimits.limits.threeSD,
        },
      },
    };

    res.json(response);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * GET /api/templates - 获取预设模板列表
 */
app.get(`${API_PREFIX}/templates`, async (req: Request, res: Response) => {
  try {
    // 获取模板目录
    const templatesDir = join(process.cwd(), 'laboratory-qc-simulator', 'templates', 'llm');

    if (!existsSync(templatesDir)) {
      return res.json({
        success: true,
        templates: [],
        message: 'Templates directory not found',
      });
    }

    // 读取模板文件
    const files = readdirSync(templatesDir).filter((f) => f.endsWith('.json'));

    const templates = await Promise.all(
      files.map(async (file) => {
        try {
          const content = readFileSync(join(templatesDir, file), 'utf-8');
          return {
            filename: file,
            content: JSON.parse(content),
          };
        } catch (e) {
          return {
            filename: file,
            error: 'Failed to parse template file',
          };
        }
      })
    );

    res.json({
      success: true,
      templates,
      count: templates.length,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * GET /api/templates/:filename - 获取单个模板
 */
app.get(`${API_PREFIX}/templates/:filename`, async (req: Request, res: Response) => {
  try {
    const { filename } = req.params;
    const templatesDir = join(process.cwd(), 'laboratory-qc-simulator', 'templates', 'llm');
    const filePath = join(templatesDir, filename);

    if (!existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        error: 'Template not found',
        filename,
      });
    }

    const content = readFileSync(filePath, 'utf-8');
    const template = JSON.parse(content);

    res.json({
      success: true,
      template,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * POST /api/templates/analyze - 分析分析仪和检测项目，生成模板
 */
app.post(`${API_PREFIX}/templates/analyze`, async (req: Request, res: Response) => {
  try {
    const { analyzer, test } = req.body;

    if (!analyzer || !test) {
      return res.status(400).json({
        success: false,
        error: 'Missing analyzer or test parameter',
      });
    }

    const generator = createLLMTemplateGenerator();
    const template = await generator.generateTemplate(analyzer, test);

    res.json({
      success: true,
      template,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

// ==================== 错误处理中间件 ====================

app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  // 保留错误记录用于生产环境诊断
  if (process.env.DEBUG === 'true') {
    console.error('Server error:', err);
  }
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'production' ? 'Server error' : err.message,
  });
});

// 启动服务器
function startServer() {
  // 启动前检查环境变量
  checkEnvBeforeStart();

  app.listen(PORT, () => {
    if (process.env.DEBUG === 'true' || process.env.NODE_ENV !== 'production') {
      console.log(`Laboratory QC Simulator API server running on port ${PORT}`);
      console.log(`API endpoint: http://localhost:${PORT}${API_PREFIX}`);
      console.log(`Web UI: http://localhost:${PORT}/`);
    }
  });
}

// 静态文件服务
app.use(express.static(join(process.cwd(), 'laboratory-qc-simulator', 'src', 'public')));

// 启动服务器
startServer();

// ==================== 导出 API 路由 ====================

/**
 * POST /api/export/csv - 导出数据为 CSV 格式
 * body: { data: ExportDataset[], options?: CSVExportOptions }
 * response: CSV 文件（application/csv）
 */
app.post(`${API_PREFIX}/export/csv`, (req: Request, res: Response) => {
  try {
    const { data, options } = req.body;

    if (!data || !Array.isArray(data)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request body: data must be an array',
      });
    }

    const csvContent = exportApiDataToCSV(data, options);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="qc-data.csv"');
    res.send(csvContent);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * POST /api/export/excel - 导出数据为 Excel 格式
 * body: { data: ExportDataset[], options?: ExcelExportOptions }
 * response: Excel 文件（application/vnd.openxmlformats-officedocument.spreadsheetml.sheet）
 */
app.post(`${API_PREFIX}/export/excel`, (req: Request, res: Response) => {
  try {
    const { data, options } = req.body;

    if (!data || !Array.isArray(data)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request body: data must be an array',
      });
    }

    const workbook = exportApiDataToExcel(data, options);

    // 将工作簿写入缓冲区
    workbook.xlsx.writeBuffer().then((buffer) => {
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="qc-data.xlsx"');
      res.send(Buffer.from(buffer));
    }).catch((err) => {
      res.status(500).json({
        success: false,
        error: 'Failed to generate Excel file',
        message: err instanceof Error ? err.message : String(err),
      });
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

// ========================================
// LLM Advanced Generator API Routes
// ========================================

// 创建全局的 LLM 高级生成器实例
let llmAdvancedGenerator: LLMAdvancedGenerator | null = null;
function getLLMAdvancedGenerator() {
  if (!llmAdvancedGenerator) {
    llmAdvancedGenerator = createLLMAdvancedGenerator();
  }
  return llmAdvancedGenerator;
}

/**
 * POST /api/llm/generate-template - 生成质控模板（支持变异参数）
 */
app.post(`${API_PREFIX}/llm/generate-template`, async (req: Request, res: Response) => {
  try {
    const { analyzer, test, variations } = req.body;

    if (!analyzer || !test) {
      return res.status(400).json({
        success: false,
        error: 'Missing analyzer or test parameter',
      });
    }

    const generator = getLLMAdvancedGenerator();
    const template = await generator.generateTemplateWithVariations(analyzer, test, variations);

    res.json({
      success: true,
      template,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * POST /api/llm/generate-run-data - 生成多 run 质控数据
 */
app.post(`${API_PREFIX}/llm/generate-run-data`, async (req: Request, res: Response) => {
  try {
    const { analyzer, test, targetValue, sd, runCount, runSize, variations, distribution } = req.body;

    if (!analyzer || !test || targetValue === undefined || sd === undefined) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameters',
      });
    }

    const config: RunGenerationConfig = {
      analyzer,
      test,
      targetValue,
      sd,
      runCount: runCount || 5,
      runSize: runSize || 20,
      distribution: distribution as 'normal' | 'uniform' | 'triangular',
      variations: variations || undefined,
    };

    const generator = getLLMAdvancedGenerator();
    const data = await generator.generateRunData(config);

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * POST /api/llm/generate-report - 生成自然语言质控报告
 */
app.post(`${API_PREFIX}/llm/generate-report`, async (req: Request, res: Response) => {
  try {
    const { data, analyzer, test } = req.body;

    if (!data || !Array.isArray(data)) {
      return res.status(400).json({
        success: false,
        error: 'Missing or invalid data parameter',
      });
    }

    const generator = getLLMAdvancedGenerator();
    const report: QCReport = await generator.generateReport(data, { analyzer, test });

    res.json({
      success: true,
      report,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * GET /api/llm/cache/stats - 获取缓存统计
 */
app.get(`${API_PREFIX}/llm/cache/stats`, (req: Request, res: Response) => {
  try {
    const generator = getLLMAdvancedGenerator();
    const stats = generator.getCacheStats();

    res.json({
      success: true,
      stats,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * DELETE /api/llm/cache - 清除缓存
 */
app.delete(`${API_PREFIX}/llm/cache`, (req: Request, res: Response) => {
  try {
    const generator = getLLMAdvancedGenerator();
    generator.clearCache();

    res.json({
      success: true,
      message: 'Cache cleared',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

// ========================================
// Configuration API Routes
// ========================================

/**
 * GET /api/config - 获取当前配置
 */
app.get(`${API_PREFIX}/config`, (req: Request, res: Response) => {
  try {
    const config = globalConfig.getConfig();
    res.json({
      success: true,
      config,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * POST /api/config - 更新配置
 */
app.post(`${API_PREFIX}/config`, (req: Request, res: Response) => {
  try {
    const { updates } = req.body;

    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({
        success: false,
        error: 'Invalid request body: updates must be an object',
      });
    }

    // 验证配置
    const validation = configValidator.validate(updates);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        error: 'Configuration validation failed',
        details: validation,
      });
    }

    // 更新配置
    globalConfig.updateConfig(updates);

    res.json({
      success: true,
      message: 'Configuration updated successfully',
      config: globalConfig.getConfig(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * POST /api/config/section/:section - 更新配置的特定部分
 */
app.post(`${API_PREFIX}/config/section/:section`, (req: Request, res: Response) => {
  try {
    const { section } = req.params;
    const { updates } = req.body;

    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({
        success: false,
        error: 'Invalid request body: updates must be an object',
      });
    }

    // 验证该 section 的配置
    const validation = configValidator.validate({ [section]: updates });
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        error: 'Configuration validation failed',
        details: validation,
      });
    }

    // 更新配置
    globalConfig.updateSection(section as keyof AppConfig, updates);

    res.json({
      success: true,
      message: 'Configuration section updated successfully',
      config: globalConfig.getConfig(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * POST /api/config/reset - 重置配置为默认值
 */
app.post(`${API_PREFIX}/config/reset`, (req: Request, res: Response) => {
  try {
    const { section } = req.body;

    if (section) {
      globalConfig.resetConfig(section as keyof AppConfig | undefined);
    } else {
      globalConfig.resetConfig();
    }

    res.json({
      success: true,
      message: section ? `Section "${section}" reset successfully` : 'Configuration reset successfully',
      config: globalConfig.getConfig(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

/**
 * GET /api/config/validate - 验证配置
 */
app.get(`${API_PREFIX}/config/validate`, (req: Request, res: Response) => {
  try {
    const config = globalConfig.getConfig();
    const validation = configValidator.validate(config);

    res.json({
      success: true,
      valid: validation.valid,
      errors: validation.errors,
      warnings: validation.warnings,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
});

// 导出 app 供测试使用
export default app;
