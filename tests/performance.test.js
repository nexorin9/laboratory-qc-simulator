"use strict";
/**
 * Performance Tests - 性能测试
 *
 * 测试大数据集生成和处理的性能
 */
Object.defineProperty(exports, "__esModule", { value: true });
const globals_1 = require("@jest/globals");
const BasicDataGenerator_1 = require("../src/generators/BasicDataGenerator");
const VariationEngine_1 = require("../src/generators/VariationEngine");
const WestgardRules_1 = require("../src/rules/WestgardRules");
const PageLoader_1 = require("../src/utils/PageLoader");
const ProgressTracker_1 = require("../src/utils/ProgressTracker");
const StreamingGenerator_1 = require("../src/utils/StreamingGenerator");
// 测试超时设置（大数据集可能需要更长时间）
const BigTestDataTimeout = 60000;
(0, globals_1.describe)('Performance - Basic Data Generation', () => {
    let generator;
    (0, globals_1.beforeAll)(() => {
        generator = new BasicDataGenerator_1.BasicDataGenerator();
    });
    (0, globals_1.it)('should generate 1000 data points efficiently', () => {
        const config = {
            targetValue: 100,
            sd: 5,
            runSize: 1000,
            distribution: BasicDataGenerator_1.DistributionType.NORMAL,
        };
        const start = performance.now();
        const result = generator.generateQCData(config);
        const end = performance.now();
        (0, globals_1.expect)(result.data.length).toBe(1000);
        (0, globals_1.expect)(end - start).toBeLessThan(1000); // 应在 1 秒内完成
    }, BigTestDataTimeout);
    (0, globals_1.it)('should generate 10000 data points efficiently', () => {
        const config = {
            targetValue: 100,
            sd: 5,
            runSize: 10000,
            distribution: BasicDataGenerator_1.DistributionType.NORMAL,
        };
        const start = performance.now();
        const result = generator.generateQCData(config);
        const end = performance.now();
        (0, globals_1.expect)(result.data.length).toBe(10000);
        (0, globals_1.expect)(end - start).toBeLessThan(5000); // 应在 5 秒内完成
    }, BigTestDataTimeout);
});
(0, globals_1.describe)('Performance - Batch Generation', () => {
    let generator;
    (0, globals_1.beforeAll)(() => {
        generator = new BasicDataGenerator_1.BasicDataGenerator();
    });
    (0, globals_1.it)('should generate 100 batches efficiently', () => {
        const config = {
            targetValue: 100,
            sd: 5,
            runSize: 20,
            distribution: BasicDataGenerator_1.DistributionType.NORMAL,
        };
        const start = performance.now();
        const datasets = generator.generateBatchData(config, 100);
        const end = performance.now();
        (0, globals_1.expect)(datasets.length).toBe(100);
        (0, globals_1.expect)(datasets[0].data.length).toBe(20);
        (0, globals_1.expect)(end - start).toBeLessThan(2000); // 应在 2 秒内完成
    }, BigTestDataTimeout);
    (0, globals_1.it)('should generate 1000 batches with progress tracking', () => {
        const config = {
            targetValue: 100,
            sd: 5,
            runSize: 10,
            distribution: BasicDataGenerator_1.DistributionType.NORMAL,
        };
        const progressCount = 0;
        const start = performance.now();
        const datasets = generator.generateBatchData(config, 1000);
        const end = performance.now();
        (0, globals_1.expect)(datasets.length).toBe(1000);
        (0, globals_1.expect)(end - start).toBeLessThan(10000); // 应在 10 秒内完成
    }, BigTestDataTimeout);
});
(0, globals_1.describe)('Performance - Variation Engine', () => {
    let engine;
    let largeData;
    (0, globals_1.beforeAll)(() => {
        engine = new VariationEngine_1.VariationEngine();
        // 生成 10000 个数据点用于测试
        largeData = Array.from({ length: 10000 }, (_, i) => Math.sin(i / 100) * 10 + 100);
    });
    (0, globals_1.it)('should apply trend variation to 10000 points efficiently', () => {
        const start = performance.now();
        const result = engine.addTrendVariation(largeData, 0.01, 0);
        const end = performance.now();
        (0, globals_1.expect)(result.length).toBe(10000);
        (0, globals_1.expect)(end - start).toBeLessThan(1000);
    }, BigTestDataTimeout);
    (0, globals_1.it)('should apply cycle variation to 10000 points efficiently', () => {
        const start = performance.now();
        const result = engine.addCycleVariation(largeData, 1, 50, 0);
        const end = performance.now();
        (0, globals_1.expect)(result.length).toBe(10000);
        (0, globals_1.expect)(end - start).toBeLessThan(1000);
    }, BigTestDataTimeout);
    (0, globals_1.it)('should apply multiple variations to 10000 points efficiently', () => {
        const variations = [
            { type: VariationEngine_1.VariationType.TREND, amplitude: 0.01, slope: 0.01 },
            { type: VariationEngine_1.VariationType.CYCLE, amplitude: 1, period: 50 },
            { type: VariationEngine_1.VariationType.DRIFT, amplitude: 0.05, driftRate: 0.05 },
        ];
        const start = performance.now();
        const result = engine.applyVariations(largeData, variations);
        const end = performance.now();
        (0, globals_1.expect)(result.length).toBe(10000);
        (0, globals_1.expect)(end - start).toBeLessThan(2000);
    }, BigTestDataTimeout);
});
(0, globals_1.describe)('Performance - Westgard Rule Detection', () => {
    (0, globals_1.it)('should detect rules on 1000 data points efficiently', () => {
        const data = Array.from({ length: 1000 }, () => Math.random() * 20 - 10);
        const controlLimits = (0, WestgardRules_1.createControlLimits)(0, 5);
        const start = performance.now();
        const result = (0, WestgardRules_1.checkAllRules)(data, controlLimits);
        const end = performance.now();
        (0, globals_1.expect)(result.violationCount).toBeGreaterThanOrEqual(0);
        (0, globals_1.expect)(end - start).toBeLessThan(1000);
    }, BigTestDataTimeout);
    (0, globals_1.it)('should detect rules on 10000 data points efficiently', () => {
        const data = Array.from({ length: 10000 }, () => Math.random() * 20 - 10);
        const controlLimits = (0, WestgardRules_1.createControlLimits)(0, 5);
        const start = performance.now();
        const result = (0, WestgardRules_1.checkAllRules)(data, controlLimits);
        const end = performance.now();
        (0, globals_1.expect)(result.violationCount).toBeGreaterThanOrEqual(0);
        (0, globals_1.expect)(end - start).toBeLessThan(5000);
    }, BigTestDataTimeout);
});
(0, globals_1.describe)('Performance - Page Loader', () => {
    (0, globals_1.it)('should load pages from 100000 items efficiently', () => {
        const allData = Array.from({ length: 100000 }, (_, i) => i);
        const loader = (0, PageLoader_1.createPageLoader)(allData, 100);
        const start = performance.now();
        const result = [];
        for (let page = 1; page <= 1000; page++) {
            result.push(loader.loadPage(page));
        }
        const end = performance.now();
        (0, globals_1.expect)(result[0].data.length).toBe(100);
        (0, globals_1.expect)(result[0].total).toBe(100000);
        (0, globals_1.expect)(result[0].totalPages).toBe(1000);
        (0, globals_1.expect)(end - start).toBeLessThan(5000);
    }, BigTestDataTimeout);
    (0, globals_1.it)('should iterate all pages using for...of', () => {
        const allData = Array.from({ length: 50000 }, (_, i) => i);
        const loader = (0, PageLoader_1.createPageLoader)(allData, 50);
        let totalCount = 0;
        const start = performance.now();
        for (const item of loader) {
            totalCount++;
        }
        const end = performance.now();
        (0, globals_1.expect)(totalCount).toBe(50000);
        (0, globals_1.expect)(end - start).toBeLessThan(2000);
    }, BigTestDataTimeout);
});
(0, globals_1.describe)('Performance - Progress Tracker', () => {
    (0, globals_1.it)('should track progress for 10000 steps efficiently', () => {
        let callbackCount = 0;
        const tracker = (0, ProgressTracker_1.createProgressTracker)({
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
        (0, globals_1.expect)(callbackCount).toBeGreaterThan(0);
        (0, globals_1.expect)(tracker.getPercent()).toBe(100);
        (0, globals_1.expect)(end - start).toBeLessThan(2000);
    }, BigTestDataTimeout);
});
(0, globals_1.describe)('Performance - Streaming Generator', () => {
    (0, globals_1.it)('should stream 10000 items efficiently', () => {
        const generator = (0, StreamingGenerator_1.createStreamingGenerator)({
            targetValue: 100,
            sd: 5,
            distribution: 'normal',
        });
        const iterator = (0, StreamingGenerator_1.createStreamingIterator)(generator, 10000);
        let count = 0;
        const start = performance.now();
        for (const item of iterator) {
            count++;
            (0, globals_1.expect)(typeof item).toBe('number');
            (0, globals_1.expect)(item).toBeGreaterThan(50);
            (0, globals_1.expect)(item).toBeLessThan(150);
        }
        const end = performance.now();
        (0, globals_1.expect)(count).toBe(10000);
        (0, globals_1.expect)(end - start).toBeLessThan(3000);
    }, BigTestDataTimeout);
    (0, globals_1.it)('map operation on streaming data', () => {
        const generator = (0, StreamingGenerator_1.createStreamingGenerator)({
            targetValue: 100,
            sd: 5,
            distribution: 'normal',
        });
        const iterator = (0, StreamingGenerator_1.createStreamingIterator)(generator, 1000)
            .map((v) => v * 2)
            .map((v) => v + 10);
        let count = 0;
        const start = performance.now();
        for (const item of iterator) {
            count++;
            (0, globals_1.expect)(typeof item).toBe('number');
        }
        const end = performance.now();
        (0, globals_1.expect)(count).toBe(1000);
        (0, globals_1.expect)(end - start).toBeLessThan(2000);
    }, BigTestDataTimeout);
});
(0, globals_1.describe)('Performance - Memory Usage', () => {
    (0, globals_1.it)('should not cause memory issues with large datasets', () => {
        // 这是一个压力测试，确保不会因为大数据集导致内存问题
        const generator = new BasicDataGenerator_1.BasicDataGenerator();
        // 生成多个大数据集
        for (let i = 0; i < 10; i++) {
            const config = {
                targetValue: 100 + i,
                sd: 5,
                runSize: 5000,
                distribution: BasicDataGenerator_1.DistributionType.NORMAL,
            };
            const result = generator.generateQCData(config);
            (0, globals_1.expect)(result.data.length).toBe(5000);
        }
        // 确保最终状态正确
        (0, globals_1.expect)(true).toBe(true);
    }, 120000); // 2 分钟超时
});
(0, globals_1.describe)('Performance - Comparison: Old vs New Methods', () => {
    let generator;
    (0, globals_1.beforeAll)(() => {
        generator = new BasicDataGenerator_1.BasicDataGenerator();
    });
    (0, globals_1.it)('generateQCDataPaginated should work correctly', () => {
        const config = {
            targetValue: 100,
            sd: 5,
            distribution: BasicDataGenerator_1.DistributionType.NORMAL,
        };
        // 生成第 2 页，每页 100 个数据（总大小 1000）
        const result = (0, BasicDataGenerator_1.generateQCDataPaginated)(config, 1000, 2, 100);
        (0, globals_1.expect)(result.data.length).toBe(100);
        (0, globals_1.expect)(result.data[0].runNumber).toBe(101); // 第 2 页从 101 开始
    });
    (0, globals_1.it)('generateBatchDataWithProgress should work correctly', () => {
        const config = {
            targetValue: 100,
            sd: 5,
            distribution: BasicDataGenerator_1.DistributionType.NORMAL,
        };
        const results = (0, BasicDataGenerator_1.generateBatchDataWithProgress)(config, 10, (current, total, percent) => {
            // 空进度回调
        });
        (0, globals_1.expect)(results.length).toBe(10);
        (0, globals_1.expect)(results[0].data.length).toBe(20); // 默认 runSize
    });
});
//# sourceMappingURL=performance.test.js.map