"use strict";
/**
 * LLM Advanced Generator Unit Tests
 */
Object.defineProperty(exports, "__esModule", { value: true });
const LLMAdvancedGenerator_1 = require("../src/generators/LLMAdvancedGenerator");
const BasicDataGenerator_1 = require("../src/generators/BasicDataGenerator");
const VariationEngine_1 = require("../src/generators/VariationEngine");
// ========================================
// PromptTemplates 测试
// ========================================
describe('PromptTemplates', () => {
    test('should have generation template', () => {
        const template = LLMAdvancedGenerator_1.PromptTemplates.getGenerationTemplate();
        expect(template).toContain('质控专家');
        expect(template).toContain('JSON');
    });
    test('should have generation template with variations', () => {
        const template = LLMAdvancedGenerator_1.PromptTemplates.getGenerationTemplateWithVariations();
        expect(template).toContain('变异');
        expect(template).toContain('random');
        expect(template).toContain('trend');
    });
    test('should have multi-run generation template', () => {
        const template = LLMAdvancedGenerator_1.PromptTemplates.getMultiRunGenerationTemplate();
        expect(template).toContain('多 run');
        expect(template).toContain('runs');
    });
    test('should have report generation template', () => {
        const template = LLMAdvancedGenerator_1.PromptTemplates.getReportGenerationTemplate();
        expect(template).toContain('质控报告');
        expect(template).toContain('概要');
    });
    test('should have variation parameters template', () => {
        const template = LLMAdvancedGenerator_1.PromptTemplates.getVariationParametersTemplate();
        expect(template).toContain('变异参数');
        expect(template).toContain('random');
        expect(template).toContain('trend');
        expect(template).toContain('cycle');
        expect(template).toContain('shift');
        expect(template).toContain('drift');
    });
});
// ========================================
// LLMAdvancedGenerator 测试
// ========================================
describe('LLMAdvancedGenerator', () => {
    let generator;
    beforeEach(() => {
        generator = new LLMAdvancedGenerator_1.LLMAdvancedGenerator();
    });
    test('should create generator instance', () => {
        expect(generator).toBeDefined();
    });
    test('should set and get API key', () => {
        generator.setApiKey('test-key-123');
        expect(generator.getApiKey()).toBe('test-key-123');
    });
    test('should clear cache', () => {
        // 这里是模拟测试，实际缓存会在调用后设置
        generator.clearCache();
        const stats = generator.getCacheStats();
        expect(stats.size).toBe(0);
    });
    test('should generate template with variations (mock)', async () => {
        const result = await generator.generateTemplateWithVariations('Beckman AU5800', 'ALT', { random: 1, trend: 0.05 });
        expect(result).toBeDefined();
        expect(result.analyzer).toBe('Beckman AU5800');
        expect(result.test).toBe('ALT');
        expect(result.targetValue).toBe(45);
    });
    test('should generate run data (mock)', async () => {
        const config = {
            analyzer: 'Beckman AU5800',
            test: 'ALT',
            targetValue: 45,
            sd: 3,
            runCount: 5,
            runSize: 20,
        };
        const result = await generator.generateRunData(config);
        expect(result).toBeDefined();
        expect(result.length).toBe(5);
        expect(result[0].values.length).toBe(20);
        expect(result[0].statistics).toBeDefined();
    });
    test('should generate report (mock)', async () => {
        const data = [
            {
                runNumber: 1,
                values: [44, 45, 46, 45, 44],
                statistics: {
                    mean: 44.8,
                    sd: 0.8,
                    cv: 1.78,
                    min: 44,
                    max: 46,
                    range: [44, 46],
                },
            },
            {
                runNumber: 2,
                values: [45, 46, 47, 46, 45],
                statistics: {
                    mean: 45.8,
                    sd: 0.8,
                    cv: 1.75,
                    min: 45,
                    max: 47,
                    range: [45, 47],
                },
            },
        ];
        const result = await generator.generateReport(data, {
            analyzer: 'Beckman AU5800',
            test: 'ALT',
        });
        expect(result).toBeDefined();
        expect(result.title).toBe('质控报告');
        expect(result.analyzerInfo.model).toBe('Beckman AU5800');
        expect(result.summary).toBeDefined();
    });
    test('should handle run data with variations', async () => {
        const variationConfigs = [
            {
                type: VariationEngine_1.VariationType.RANDOM,
                amplitude: 1,
            },
            {
                type: VariationEngine_1.VariationType.TREND,
                amplitude: 0.1,
                slope: 0.05,
            },
        ];
        const config = {
            analyzer: 'Beckman AU5800',
            test: 'ALT',
            targetValue: 45,
            sd: 3,
            runCount: 3,
            runSize: 10,
            variations: variationConfigs,
        };
        const result = await generator.generateRunData(config);
        expect(result).toBeDefined();
        expect(result.length).toBe(3);
        // 变异后数据应该与原始数据分布不同
        expect(result[0].values.length).toBe(10);
    });
});
// ========================================
// 辅助函数测试
// ========================================
describe('Batch Generation', () => {
    test('should batch generate templates', async () => {
        const generator = (0, LLMAdvancedGenerator_1.createLLMAdvancedGenerator)();
        const items = [
            { analyzer: 'Beckman AU5800', test: 'ALT' },
            { analyzer: 'Beckman AU5800', test: 'AST' },
            { analyzer: 'Roche Cobas', test: 'ALT' },
        ];
        const results = await (0, LLMAdvancedGenerator_1.batchGenerateTemplates)(generator, items, 2);
        expect(results.length).toBe(3);
        expect(results[0]).toBeDefined();
    });
});
describe('Selective Generation', () => {
    test('should selectively generate based on fields', async () => {
        const generator = (0, LLMAdvancedGenerator_1.createLLMAdvancedGenerator)();
        const result = await (0, LLMAdvancedGenerator_1.selectiveGenerate)(generator, 'Beckman AU5800', 'ALT', ['targetValue', 'sd', 'controlLimits']);
        expect(result).toBeDefined();
    });
});
// ========================================
// Integration 测试
// ========================================
describe('LLMAdvancedGenerator Integration', () => {
    let generator;
    let baseGenerator;
    beforeEach(() => {
        generator = new LLMAdvancedGenerator_1.LLMAdvancedGenerator();
        baseGenerator = new BasicDataGenerator_1.BasicDataGenerator();
    });
    test('should generate and validate run data end-to-end', async () => {
        // 1. 生成质控数据
        const config = {
            analyzer: 'Beckman AU5800',
            test: 'ALT',
            targetValue: 45,
            sd: 3,
            runCount: 3,
            runSize: 20,
        };
        const data = await generator.generateRunData(config);
        // 2. 验证数据格式
        expect(data).toHaveLength(3);
        data.forEach((run) => {
            expect(run.values).toHaveLength(20);
            expect(run.values.every((v) => typeof v === 'number')).toBe(true);
            expect(run.statistics).toBeDefined();
            expect(run.statistics.mean).toBeCloseTo(45, -1); // 约等于 45
            expect(run.statistics.cv).toBeCloseTo(6.67, -1); // 约等于 6.67%
        });
    });
    test('should generate comprehensive report', async () => {
        // 生成测试数据
        const config = {
            analyzer: 'Beckman AU5800',
            test: 'ALT',
            targetValue: 45,
            sd: 3,
            runCount: 5,
            runSize: 20,
        };
        const data = await generator.generateRunData(config);
        // 生成报告
        const report = await generator.generateReport(data, {
            analyzer: 'Beckman AU5800',
            test: 'ALT',
        });
        // 验证报告
        expect(report.title).toBe('质控报告');
        expect(report.analyzerInfo.test).toBe('ALT');
        expect(report.summary.totalRuns).toBe(5);
        expect(report.runDetails).toHaveLength(5);
        expect(report.recommendations).toBeDefined();
    });
    test('should cache generated results', async () => {
        const config = {
            analyzer: 'Beckman AU5800',
            test: 'ALT',
            targetValue: 45,
            sd: 3,
            runCount: 3,
            runSize: 20,
        };
        // 第一次调用 - 应该添加到缓存
        const result1 = await generator.generateRunData(config);
        const stats1 = generator.getCacheStats();
        // 第二次调用 - 应该从缓存读取
        const result2 = await generator.generateRunData(config);
        const stats2 = generator.getCacheStats();
        // 缓存应该已填充（第一次调用后）
        expect(stats1.size).toBeGreaterThanOrEqual(1);
        // 第二次调用应该返回相同的结果
        expect(result2).toEqual(result1);
    });
});
//# sourceMappingURL=llm.advanced.generator.test.js.map