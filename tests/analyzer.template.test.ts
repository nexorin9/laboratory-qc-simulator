import { readFileSync, readdirSync } from 'fs';
import { join, dirname, resolve } from 'path';

// 在 CommonJS 中 __dirname 是全局变量，不能重新声明
// 这里直接使用 dirname(__filename) 获取当前目录
const testDir = dirname(__filename);
// 获取项目根目录（tests/ 的上三级：../laboratory-qc-simulator/）
const projectRoot = resolve(testDir, '..');
const templatesDir = join(projectRoot, 'templates', 'analyzers');

/**
 * 验证分析仪模板格式的测试
 */
describe('Analyzer Template Validation', () => {
  // 使用 projectRoot 变量，避免硬编码路径
  const templatesDir = join(projectRoot, 'templates', 'analyzers');

  interface AnalyzerTemplate {
    analyzerInfo: {
      name: string;
      manufacturer: string;
      model: string;
      type: string;
    };
    defaultTests: Array<{
      code: string;
      name: string;
      unit: string;
      method: string;
    }>;
    typicalControlLimits: {
      normalLevel: { target: number; SD: number };
      abnormalLevel: { target: number; SD: number };
    };
    recommended质控品: {
      level1: { name: string };
      level2: { name: string };
    };
    runParameters: {
      minRunSize: number;
      maxRunSize: number;
      defaultRunSize: number;
    };
    西格玛指标: {
      targetSigma: number;
      minimumAcceptableSigma: number;
      qualityGoal: Record<string, number>;
    };
  }

  const templateFiles = readdirSync(templatesDir).filter(f => f.endsWith('.json'));

  test('所有模板文件都存在且可读', () => {
    expect(templateFiles.length).toBeGreaterThan(0);
    templateFiles.forEach(file => {
      const filePath = join(templatesDir, file);
      expect(() => readFileSync(filePath, 'utf8')).not.toThrow();
    });
  });

  test('每个模板都包含 analyzerInfo', () => {
    templateFiles.forEach(file => {
      const filePath = join(templatesDir, file);
      const content = JSON.parse(readFileSync(filePath, 'utf8')) as AnalyzerTemplate;
      expect(content.analyzerInfo).toBeDefined();
      expect(content.analyzerInfo.name).toBeDefined();
      expect(content.analyzerInfo.manufacturer).toBeDefined();
      expect(content.analyzerInfo.model).toBeDefined();
    });
  });

  test('每个模板都包含 defaultTests 数组', () => {
    templateFiles.forEach(file => {
      const filePath = join(templatesDir, file);
      const content = JSON.parse(readFileSync(filePath, 'utf8')) as AnalyzerTemplate;
      expect(Array.isArray(content.defaultTests)).toBe(true);
      expect(content.defaultTests.length).toBeGreaterThan(0);
      content.defaultTests.forEach(test => {
        expect(test.code).toBeDefined();
        expect(test.name).toBeDefined();
        expect(test.unit).toBeDefined();
      });
    });
  });

  test('每个模板都包含 typicalControlLimits', () => {
    templateFiles.forEach(file => {
      const filePath = join(templatesDir, file);
      const content = JSON.parse(readFileSync(filePath, 'utf8')) as AnalyzerTemplate;
      expect(content.typicalControlLimits).toBeDefined();
      expect(content.typicalControlLimits.normalLevel).toBeDefined();
      expect(content.typicalControlLimits.abnormalLevel).toBeDefined();
      expect(content.typicalControlLimits.normalLevel.target).toBe(1.0);
      expect(content.typicalControlLimits.abnormalLevel.target).toBe(2.0);
    });
  });

  test('每个模板都包含 recommended质控品', () => {
    templateFiles.forEach(file => {
      const filePath = join(templatesDir, file);
      const content = JSON.parse(readFileSync(filePath, 'utf8')) as AnalyzerTemplate;
      expect(content.recommended质控品).toBeDefined();
      expect(content.recommended质控品.level1).toBeDefined();
      expect(content.recommended质控品.level2).toBeDefined();
    });
  });

  test('每个模板都包含 runParameters', () => {
    templateFiles.forEach(file => {
      const filePath = join(templatesDir, file);
      const content = JSON.parse(readFileSync(filePath, 'utf8')) as AnalyzerTemplate;
      expect(content.runParameters).toBeDefined();
      expect(content.runParameters.minRunSize).toBeLessThan(content.runParameters.defaultRunSize);
      expect(content.runParameters.defaultRunSize).toBeLessThan(content.runParameters.maxRunSize);
    });
  });

  test('Beckman AU5800 模板验证', () => {
    const filePath = join(templatesDir, 'beckman-au5800.json');
    const content = JSON.parse(readFileSync(filePath, 'utf8')) as AnalyzerTemplate;
    expect(content.analyzerInfo.name).toBe('Beckman AU5800');
    expect(content.analyzerInfo.manufacturer).toBe('Beckman Coulter');
    expect(content.analyzerInfo.model).toBe('AU5800');
    expect(content.defaultTests.some(t => t.code === 'ALT')).toBe(true);
    expect(content.defaultTests.some(t => t.code === 'GLU')).toBe(true);
  });

  test('Roche Cobas c501 模板验证', () => {
    const filePath = join(templatesDir, 'roche-cobas-c501.json');
    const content = JSON.parse(readFileSync(filePath, 'utf8')) as AnalyzerTemplate;
    expect(content.analyzerInfo.name).toBe('Roche cobas c 501');
    expect(content.analyzerInfo.manufacturer).toBe('Roche Diagnostics');
    expect(content.analyzerInfo.model).toBe('cobas c 501');
    expect(content.defaultTests.some(t => t.code === 'ALT')).toBe(true);
    expect(content.defaultTests.some(t => t.code === 'HBA1C')).toBe(true);
  });

  test('Siemens ADVIA 2400 模板验证', () => {
    const filePath = join(templatesDir, 'siemens-advia2400.json');
    const content = JSON.parse(readFileSync(filePath, 'utf8')) as AnalyzerTemplate;
    expect(content.analyzerInfo.name).toBe('Siemens ADVIA 2400');
    expect(content.analyzerInfo.manufacturer).toBe('Siemens Healthineers');
    expect(content.analyzerInfo.model).toBe('ADVIS 2400');
    expect(content.defaultTests.some(t => t.code === 'ALT')).toBe(true);
    expect(content.defaultTests.some(t => t.code === 'Ca')).toBe(true);
  });

  test('所有模板的测试代码都是唯一的', () => {
    templateFiles.forEach(file => {
      const filePath = join(templatesDir, file);
      const content = JSON.parse(readFileSync(filePath, 'utf8')) as AnalyzerTemplate;
      const codes = content.defaultTests.map(t => t.code);
      const uniqueCodes = new Set(codes);
      expect(codes.length).toBe(uniqueCodes.size);
    });
  });

  test('每个模板都包含西格玛指标', () => {
    templateFiles.forEach(file => {
      const filePath = join(templatesDir, file);
      const content = JSON.parse(readFileSync(filePath, 'utf8')) as AnalyzerTemplate;
      expect(content.西格玛指标).toBeDefined();
      expect(content.西格玛指标.targetSigma).toBe(6.0);
      expect(content.西格玛指标.minimumAcceptableSigma).toBe(4.0);
      expect(content.西格玛指标.qualityGoal).toBeDefined();
    });
  });
});
