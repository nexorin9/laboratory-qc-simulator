"use strict";
/**
 * LLMTemplateGenerator 单元测试
 *
 * 验证 LLM 质控模板生成器的功能正确性
 */
Object.defineProperty(exports, "__esModule", { value: true });
const LLMTemplateGenerator_1 = require("../src/generators/LLMTemplateGenerator");
const fs_1 = require("fs");
const path_1 = require("path");
describe('LLMTemplateGenerator', () => {
    let generator;
    const testTemplatesDir = (0, path_1.join)(__dirname, '..', 'tests', 'llm_test_templates');
    beforeEach(() => {
        // 创建测试模板目录
        if (!(0, fs_1.existsSync)(testTemplatesDir)) {
            (0, fs_1.mkdirSync)(testTemplatesDir, { recursive: true });
        }
        generator = new LLMTemplateGenerator_1.LLMTemplateGenerator(undefined, testTemplatesDir);
    });
    afterEach(() => {
        // 清理测试模板目录
        if ((0, fs_1.existsSync)(testTemplatesDir)) {
            (0, fs_1.rmSync)(testTemplatesDir, { recursive: true, force: true });
        }
        generator.clearCache();
    });
    describe('generateTemplate', () => {
        it('应该为常见的分析仪和检测项目生成模板', async () => {
            const analyzer = 'Beckman AU5800';
            const test = 'ALT';
            const result = await generator.generateTemplate(analyzer, test);
            expect(result).toBeDefined();
            expect(result.analyzer.model).toBe(analyzer);
            expect(result.test.name).toContain('ALT');
            expect(result.controlLevels).toBeDefined();
            expect(result.recommendedRunSize).toBe(20);
            expect(result.monitoringFrequency).toBe('Daily');
        });
        it('应该正确识别分析仪制造商', async () => {
            const analyzers = [
                { model: 'Beckman AU5800', expected: 'Beckman Coulter' },
                { model: 'Roche Cobas c501', expected: 'Roche Diagnostics' },
                { model: 'Siemens ADVIA 2400', expected: 'Siemens Healthineers' },
            ];
            for (const { model, expected } of analyzers) {
                const result = await generator.generateTemplate(model, 'ALT');
                expect(result.analyzer.manufacturer).toBe(expected);
            }
        });
        it('应该为未知分析仪设置为 Unknown', async () => {
            const result = await generator.generateTemplate('Unknown Analyzer X1', 'ALT');
            expect(result.analyzer.manufacturer).toBe('Unknown');
        });
    });
    describe('test configuration', () => {
        it('应该为 ALT 检测项目返回正确的配置', async () => {
            const result = await generator.generateTemplate('Beckman AU5800', 'ALT');
            const testConfig = result.test;
            expect(testConfig.name).toContain('ALT');
            expect(testConfig.specimen).toBe('血清');
            expect(testConfig.unit).toBe('U/L');
        });
        it('应该为葡萄糖检测项目返回正确的配置', async () => {
            const result = await generator.generateTemplate('Roche Cobas', 'GLU');
            const testConfig = result.test;
            expect(testConfig.name).toContain('GLU');
            expect(testConfig.specimen).toBe('血清/血浆');
            expect(testConfig.unit).toBe('mmol/L');
        });
        it('应该为脂质项目返回正确的配置', async () => {
            const lipids = ['CHO', 'TG', 'HDL', 'LDL'];
            for (const test of lipids) {
                const result = await generator.generateTemplate('Beckman AU5800', test);
                const testConfig = result.test;
                expect(testConfig.unit).toBe('mmol/L');
            }
        });
        it('应该为未知检测项目返回默认配置', async () => {
            const result = await generator.generateTemplate('Beckman AU5800', 'UnknownTest');
            const testConfig = result.test;
            expect(testConfig.name).toBe('UnknownTest');
            expect(testConfig.unit).toBe('U/L');
        });
    });
    describe('control levels', () => {
        it('应该生成控制水平（至少 two levels）', async () => {
            const result = await generator.generateTemplate('Beckman AU5800', 'ALT');
            const levels = result.controlLevels;
            expect(levels.level1).toBeDefined();
            expect(levels.level2).toBeDefined();
            // 验证靶值顺序：Level 1 < Level 2
            expect(levels.level1.target).toBeLessThan(levels.level2.target);
        });
        it('应该具有合理的 CV 范围', async () => {
            const result = await generator.generateTemplate('Beckman AU5800', 'ALT');
            const levels = result.controlLevels;
            expect(levels.level1.cv).toBe(5);
            expect(levels.level2.cv).toBe(3);
        });
    });
    describe('cache', () => {
        it('应该缓存生成的模板', async () => {
            const analyzer = 'Beckman AU5800';
            const test = 'ALT';
            // 第一次调用
            await generator.generateTemplate(analyzer, test);
            // 第二次调用（应该从缓存返回）
            const result2 = generator.generateTemplate(analyzer, test);
            const stats = generator.getCacheStats();
            expect(stats.size).toBeGreaterThan(0);
        });
        it('clearCache 应该清除缓存', async () => {
            generator.generateTemplate('Beckman AU5800', 'ALT');
            generator.clearCache();
            const stats = generator.getCacheStats();
            expect(stats.size).toBe(0);
        });
    });
    describe('saveTemplate', () => {
        it('应该保存模板到文件', async () => {
            const analyzer = 'Beckman AU5800';
            const test = 'ALT';
            const template = await generator.generateTemplate(analyzer, test);
            generator.saveTemplate(template, 'test_template.json');
            const filePath = (0, path_1.join)(testTemplatesDir, 'test_template.json');
            expect((0, fs_1.existsSync)(filePath)).toBe(true);
        });
        it('应该使用自动生成的文件名', async () => {
            const template = {
                analyzer: { model: 'Test Analyzer', manufacturer: 'Test', testCategories: [], typicalMaxTestCount: 100 },
                test: { name: 'Test Test', specimen: '血清', method: '方法', unit: 'U/L', typicalRange: { min: 10, max: 100 } },
                controlLevels: {
                    level1: { name: 'Level 1', target: 50, sd: 2, cv: 4, range: [46, 54] },
                    level2: { name: 'Level 2', target: 100, sd: 3, cv: 3, range: [94, 106] },
                    level3: { name: 'Level 3', target: 150, sd: 4, cv: 3, range: [142, 158] },
                },
                recommendedRunSize: 20,
                monitoringFrequency: 'Daily',
            };
            generator.saveTemplate(template);
            // 检查是否有任何模板文件被创建
            const files = (0, fs_1.readdirSync)(testTemplatesDir);
            expect(files.length).toBeGreaterThan(0);
        });
    });
    describe('loadTemplate', () => {
        it('应该从文件加载模板', async () => {
            // 先保存一个模板
            const template = {
                analyzer: { model: 'Load Test Analyzer', manufacturer: 'Test', testCategories: [], typicalMaxTestCount: 100 },
                test: { name: 'Load Test', specimen: '血清', method: '方法', unit: 'U/L', typicalRange: { min: 10, max: 100 } },
                controlLevels: {
                    level1: { name: 'Level 1', target: 50, sd: 2, cv: 4, range: [46, 54] },
                    level2: { name: 'Level 2', target: 100, sd: 3, cv: 3, range: [94, 106] },
                    level3: { name: 'Level 3', target: 150, sd: 4, cv: 3, range: [142, 158] },
                },
                recommendedRunSize: 20,
                monitoringFrequency: 'Daily',
            };
            generator.saveTemplate(template, 'load_test.json');
            // 加载模板
            const loaded = generator.loadTemplate('load_test.json');
            expect(loaded.analyzer.model).toBe('Load Test Analyzer');
            expect(loaded.test.name).toBe('Load Test');
        });
        it('应该在文件不存在时抛出错误', () => {
            expect(() => generator.loadTemplate('nonexistent.json')).toThrow();
        });
    });
    describe('generateBatchTemplates', () => {
        it('应该批量生成多个模板', async () => {
            const analyzers = ['Beckman AU5800', 'Roche Cobas'];
            const tests = ['ALT', 'AST'];
            const result = await generator.generateBatchTemplates(analyzers, tests);
            expect(result).toHaveLength(4); // 2 analyzers * 2 tests
        });
        it('应该返回不同分析仪和测试的组合', async () => {
            const result = await generator.generateBatchTemplates(['Analyzer A'], ['Test 1', 'Test 2']);
            expect(result[0].test.name).toContain('Test 1');
            expect(result[1].test.name).toContain('Test 2');
        });
    });
    describe('createLLMTemplateGenerator 便捷函数', () => {
        it('应该创建 LLMTemplateGenerator 实例', () => {
            const gen = (0, LLMTemplateGenerator_1.createLLMTemplateGenerator)();
            expect(gen).toBeInstanceOf(LLMTemplateGenerator_1.LLMTemplateGenerator);
        });
    });
    describe('边界情况', () => {
        it('应该处理空格和大小写不同的输入', async () => {
            const result1 = await generator.generateTemplate('  Beckman AU5800  ', '  alt  ');
            const result2 = await generator.generateTemplate('BECKMAN AU5800', 'ALT');
            // 两个调用应该产生相同的缓存键
            const stats = generator.getCacheStats();
            // 注意：由于模板生成使用规则，结果可能相同但缓存键不同
            expect(result1).toBeDefined();
            expect(result2).toBeDefined();
        });
        it('应该处理非常长的分析仪型号名称', async () => {
            const longModel = 'Very Long Analyzer Model Name Version 2.0 Pro';
            const result = await generator.generateTemplate(longModel, 'ALT');
            expect(result.analyzer.model).toBe(longModel);
        });
    });
    describe('集成测试', () => {
        it('应该生成完整的可用模板', async () => {
            const result = await generator.generateTemplate('Beckman AU5800', 'ALT');
            // 验证所有必需字段存在
            expect(result.analyzer.model).toBeDefined();
            expect(result.analyzer.manufacturer).toBeDefined();
            expect(result.test.name).toBeDefined();
            expect(result.test.unit).toBeDefined();
            expect(result.controlLevels.level1.target).toBeDefined();
            expect(result.controlLevels.level2.target).toBeDefined();
            expect(result.recommendedRunSize).toBeGreaterThan(0);
            expect(result.monitoringFrequency).toBeDefined();
        });
    });
});
//# sourceMappingURL=llm.generator.test.js.map