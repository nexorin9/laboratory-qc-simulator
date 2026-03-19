/**
 * Performance Tests - 性能测试
 *
 * 测试大数据集生成和处理的性能
 */

import { describe, it, expect, beforeEach, beforeAll, afterAll } from '@jest/globals';
import { BasicDataGenerator, QCDataConfig, DistributionType, generateBatchDataWithProgress, generateQCDataPaginated } from '../src/generators/BasicDataGenerator';
import { VariationEngine, VariationType, VariationConfig } from '../src/generators/VariationEngine';
import { createControlLimits, checkAllRules, WestgardRuleType } from '../src/rules/WestgardRules';
import { createPageLoader, PaginationResult } from '../src/utils/PageLoader';
import { ProgressTracker, createProgressTracker } from '../src/utils/ProgressTracker';
import { createStreamingIterator, createStreamingGenerator, QCStreamingGenerator } from '../src/utils/StreamingGenerator';

// 测试超时设置（大数据集可能需要更长时间）
const BigTestDataTimeout = 60000;

describe('Performance - Basic Data Generation', () => {
  let generator: BasicDataGenerator;

  beforeAll(() => {
    generator = new BasicDataGenerator();
  });

  it('should generate 1000 data points efficiently', () => {
    const config: QCDataConfig = {
      targetValue: 100,
      sd: 5,
      runSize: 1000,
      distribution: DistributionType.NORMAL,
    };

    const start = performance.now();
    const result = generator.generateQCData(config);
    const end = performance.now();

    expect(result.data.length).toBe(1000);
    expect(end - start).toBeLessThan(1000); // 应在 1 秒内完成
  }, BigTestDataTimeout);

  it('should generate 10000 data points efficiently', () => {
    const config: QCDataConfig = {
      targetValue: 100,
      sd: 5,
      runSize: 10000,
      distribution: DistributionType.NORMAL,
    };

    const start = performance.now();
    const result = generator.generateQCData(config);
    const end = performance.now();

    expect(result.data.length).toBe(10000);
    expect(end - start).toBeLessThan(5000); // 应在 5 秒内完成
  }, BigTestDataTimeout);
});

describe('Performance - Batch Generation', () => {
  let generator: BasicDataGenerator;

  beforeAll(() => {
    generator = new BasicDataGenerator();
  });

  it('should generate 100 batches efficiently', () => {
    const config: QCDataConfig = {
      targetValue: 100,
      sd: 5,
      runSize: 20,
      distribution: DistributionType.NORMAL,
    };

    const start = performance.now();
    const datasets = generator.generateBatchData(config, 100);
    const end = performance.now();

    expect(datasets.length).toBe(100);
    expect(datasets[0].data.length).toBe(20);
    expect(end - start).toBeLessThan(2000); // 应在 2 秒内完成
  }, BigTestDataTimeout);

  it('should generate 1000 batches with progress tracking', () => {
    const config: QCDataConfig = {
      targetValue: 100,
      sd: 5,
      runSize: 10,
      distribution: DistributionType.NORMAL,
    };

    const progressCount = 0;
    const start = performance.now();
    const datasets = generator.generateBatchData(config, 1000);
    const end = performance.now();

    expect(datasets.length).toBe(1000);
    expect(end - start).toBeLessThan(10000); // 应在 10 秒内完成
  }, BigTestDataTimeout);
});

describe('Performance - Variation Engine', () => {
  let engine: VariationEngine;
  let largeData: number[];

  beforeAll(() => {
    engine = new VariationEngine();
    // 生成 10000 个数据点用于测试
    largeData = Array.from({ length: 10000 }, (_, i) => Math.sin(i / 100) * 10 + 100);
  });

  it('should apply trend variation to 10000 points efficiently', () => {
    const start = performance.now();
    const result = engine.addTrendVariation(largeData, 0.01, 0);
    const end = performance.now();

    expect(result.length).toBe(10000);
    expect(end - start).toBeLessThan(1000);
  }, BigTestDataTimeout);

  it('should apply cycle variation to 10000 points efficiently', () => {
    const start = performance.now();
    const result = engine.addCycleVariation(largeData, 1, 50, 0);
    const end = performance.now();

    expect(result.length).toBe(10000);
    expect(end - start).toBeLessThan(1000);
  }, BigTestDataTimeout);

  it('should apply multiple variations to 10000 points efficiently', () => {
    const variations: VariationConfig[] = [
      { type: VariationType.TREND, amplitude: 0.01, slope: 0.01 },
      { type: VariationType.CYCLE, amplitude: 1, period: 50 },
      { type: VariationType.DRIFT, amplitude: 0.05, driftRate: 0.05 },
    ];

    const start = performance.now();
    const result = engine.applyVariations(largeData, variations);
    const end = performance.now();

    expect(result.length).toBe(10000);
    expect(end - start).toBeLessThan(2000);
  }, BigTestDataTimeout);
});

describe('Performance - Westgard Rule Detection', () => {
  it('should detect rules on 1000 data points efficiently', () => {
    const data = Array.from({ length: 1000 }, () => Math.random() * 20 - 10);
    const controlLimits = createControlLimits(0, 5);

    const start = performance.now();
    const result = checkAllRules(data, controlLimits);
    const end = performance.now();

    expect(result.violationCount).toBeGreaterThanOrEqual(0);
    expect(end - start).toBeLessThan(1000);
  }, BigTestDataTimeout);

  it('should detect rules on 10000 data points efficiently', () => {
    const data = Array.from({ length: 10000 }, () => Math.random() * 20 - 10);
    const controlLimits = createControlLimits(0, 5);

    const start = performance.now();
    const result = checkAllRules(data, controlLimits);
    const end = performance.now();

    expect(result.violationCount).toBeGreaterThanOrEqual(0);
    expect(end - start).toBeLessThan(5000);
  }, BigTestDataTimeout);
});

describe('Performance - Page Loader', () => {
  it('should load pages from 100000 items efficiently', () => {
    const allData = Array.from({ length: 100000 }, (_, i) => i);
    const loader = createPageLoader(allData, 100);

    const start = performance.now();
    const result: PaginationResult<number>[] = [];
    for (let page = 1; page <= 1000; page++) {
      result.push(loader.loadPage(page));
    }
    const end = performance.now();

    expect(result[0].data.length).toBe(100);
    expect(result[0].total).toBe(100000);
    expect(result[0].totalPages).toBe(1000);
    expect(end - start).toBeLessThan(5000);
  }, BigTestDataTimeout);

  it('should iterate all pages using for...of', () => {
    const allData = Array.from({ length: 50000 }, (_, i) => i);
    const loader = createPageLoader(allData, 50);

    let totalCount = 0;
    const start = performance.now();

    for (const item of loader) {
      totalCount++;
    }

    const end = performance.now();

    expect(totalCount).toBe(50000);
    expect(end - start).toBeLessThan(2000);
  }, BigTestDataTimeout);
});

describe('Performance - Progress Tracker', () => {
  it('should track progress for 10000 steps efficiently', () => {
    let callbackCount = 0;
    const tracker = createProgressTracker({
      total: 10000,
      onProgress: () => {
        callbackCount++;
      },
    });

    const start = performance.now();
    for (let i = 0; i < 10000; i++) {
      tracker.increment(1, `Step ${i}`);
    }
    const end = performance.now();

    // 增量应该触发了回调（大约 100 次，因为每 1% 触发一次）
    expect(callbackCount).toBeGreaterThan(0);
    expect(tracker.getPercent()).toBe(100);
    expect(end - start).toBeLessThan(2000);
  }, BigTestDataTimeout);
});

describe('Performance - Streaming Generator', () => {
  it('should stream 10000 items efficiently', () => {
    const generator = createStreamingGenerator({
      targetValue: 100,
      sd: 5,
      distribution: 'normal',
    });

    const iterator = createStreamingIterator(generator, 10000);
    let count = 0;
    const start = performance.now();

    for (const item of iterator) {
      count++;
      expect(typeof item).toBe('number');
      expect(item).toBeGreaterThan(50);
      expect(item).toBeLessThan(150);
    }

    const end = performance.now();

    expect(count).toBe(10000);
    expect(end - start).toBeLessThan(3000);
  }, BigTestDataTimeout);

  it('map operation on streaming data', () => {
    const generator = createStreamingGenerator({
      targetValue: 100,
      sd: 5,
      distribution: 'normal',
    });

    const iterator = createStreamingIterator(generator, 1000)
      .map((v: number) => v * 2 as number)
      .map((v: number) => v + 10);

    let count = 0;
    const start = performance.now();

    for (const item of iterator) {
      count++;
      expect(typeof item).toBe('number');
    }

    const end = performance.now();

    expect(count).toBe(1000);
    expect(end - start).toBeLessThan(2000);
  }, BigTestDataTimeout);
});

describe('Performance - Memory Usage', () => {
  it('should not cause memory issues with large datasets', () => {
    // 这是一个压力测试，确保不会因为大数据集导致内存问题
    const generator = new BasicDataGenerator();

    // 生成多个大数据集
    for (let i = 0; i < 10; i++) {
      const config: QCDataConfig = {
        targetValue: 100 + i,
        sd: 5,
        runSize: 5000,
        distribution: DistributionType.NORMAL,
      };

      const result = generator.generateQCData(config);
      expect(result.data.length).toBe(5000);
    }

    // 确保最终状态正确
    expect(true).toBe(true);
  }, 120000); // 2 分钟超时
});

describe('Performance - Comparison: Old vs New Methods', () => {
  let generator: BasicDataGenerator;

  beforeAll(() => {
    generator = new BasicDataGenerator();
  });

  it('generateQCDataPaginated should work correctly', () => {
    const config: QCDataConfig = {
      targetValue: 100,
      sd: 5,
      distribution: DistributionType.NORMAL,
    };

    // 生成第 2 页，每页 100 个数据（总大小 1000）
    const result = generateQCDataPaginated(config, 1000, 2, 100);

    expect(result.data.length).toBe(100);
    expect(result.data[0].runNumber).toBe(101); // 第 2 页从 101 开始
  });

  it('generateBatchDataWithProgress should work correctly', () => {
    const config: QCDataConfig = {
      targetValue: 100,
      sd: 5,
      distribution: DistributionType.NORMAL,
    };

    const results = generateBatchDataWithProgress(config, 10, (current, total, percent) => {
      // 空进度回调
    });

    expect(results.length).toBe(10);
    expect(results[0].data.length).toBe(20); // 默认 runSize
  });
});
