"use strict";
/**
 * BasicDataGenerator 单元测试
 *
 * 验证质控数据生成器的功能正确性
 */
Object.defineProperty(exports, "__esModule", { value: true });
const BasicDataGenerator_1 = require("../src/generators/BasicDataGenerator");
describe('BasicDataGenerator', () => {
    describe('generateSingleDataPoint', () => {
        it('应该生成接近靶值的数据', () => {
            const generator = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const config = {
                targetValue: 100,
                sd: 5,
            };
            const value = generator.generateSingleDataPoint(config);
            // 值应该在靶值附近（3个标准差范围内）
            expect(value).toBeGreaterThanOrEqual(85);
            expect(value).toBeLessThanOrEqual(115);
        });
        it('应该使用自定义种子产生可重现的结果', () => {
            const config = {
                targetValue: 100,
                sd: 5,
            };
            const generator1 = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const generator2 = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const value1 = generator1.generateSingleDataPoint(config);
            const value2 = generator2.generateSingleDataPoint(config);
            expect(value1).toBe(value2);
        });
        it('应该使用不同种子产生不同的结果', () => {
            const config = {
                targetValue: 100,
                sd: 5,
            };
            const generator1 = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const generator2 = new BasicDataGenerator_1.BasicDataGenerator(54321);
            const value1 = generator1.generateSingleDataPoint(config);
            const value2 = generator2.generateSingleDataPoint(config);
            // 几乎不可能相同
            expect(value1).not.toBe(value2);
        });
        it('应该支持均匀分布', () => {
            const generator = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const config = {
                targetValue: 100,
                sd: 5,
                distribution: BasicDataGenerator_1.DistributionType.UNIFORM,
            };
            const value = generator.generateSingleDataPoint(config);
            // 均匀分布的值也应该在合理范围内
            expect(value).toBeGreaterThanOrEqual(85);
            expect(value).toBeLessThanOrEqual(115);
        });
        it('应该支持三角分布', () => {
            const generator = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const config = {
                targetValue: 100,
                sd: 5,
                distribution: BasicDataGenerator_1.DistributionType.TRIANGULAR,
            };
            const value = generator.generateSingleDataPoint(config);
            expect(value).toBeGreaterThanOrEqual(85);
            expect(value).toBeLessThanOrEqual(115);
        });
    });
    describe('generateQCData', () => {
        it('应该生成指定数量的数据点', () => {
            const generator = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const config = {
                targetValue: 100,
                sd: 5,
                runSize: 20,
            };
            const result = generator.generateQCData(config);
            expect(result.data).toHaveLength(20);
            expect(result.statistics.count).toBe(20);
        });
        it('应该返回正确的统计信息', () => {
            const generator = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const config = {
                targetValue: 100,
                sd: 5,
                runSize: 100,
            };
            const result = generator.generateQCData(config);
            // 均值应该接近靶值
            expect(result.statistics.mean).toBeCloseTo(100, -1);
            // 标准差应该接近设定值
            expect(result.statistics.sd).toBeCloseTo(5, -1);
            // 最大值应该大于最小值
            expect(result.statistics.max).toBeGreaterThan(result.statistics.min);
        });
        it('应该使用 CV 参数计算 SD', () => {
            const generator = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const config = {
                targetValue: 100,
                cv: 5, // 5% CV
                distribution: BasicDataGenerator_1.DistributionType.NORMAL,
                runSize: 20,
            };
            const result = generator.generateQCData(config);
            // 实际 SD 应该是 100 * 5% = 5
            expect(result.config.sd).toBe(5);
            expect(result.statistics.sd).toBeCloseTo(5, -1);
        });
        it('CV 参数应覆盖 SD 参数', () => {
            const generator = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const config = {
                targetValue: 100,
                sd: 10, // 这个值应该被 CV 覆盖
                cv: 2, // 2% CV = 2
                runSize: 20,
            };
            const result = generator.generateQCData(config);
            expect(result.config.sd).toBe(2);
        });
        it('应该生成带偏移的数据', () => {
            const generator = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const config = {
                targetValue: 100,
                sd: 5,
                runSize: 20,
            };
            // 从第10个点开始，+2SD 偏移
            const result = generator.generateQCDataWithOffset(config, 2, 10);
            // 前9个点应该接近靶值
            const earlyValues = result.data.slice(0, 9).map(d => d.value);
            const earlyMean = earlyValues.reduce((a, b) => a + b, 0) / 9;
            expect(earlyMean).toBeCloseTo(100, -1);
            // 后面的点应该有偏移（均值应该显著高于105，即+1SD）
            const lateValues = result.data.slice(10).map(d => d.value);
            const lateMean = lateValues.reduce((a, b) => a + b, 0) / lateValues.length;
            expect(lateMean).toBeGreaterThan(105);
        });
    });
    describe('generateBatchData', () => {
        it('应该生成多个数据集', () => {
            const generator = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const config = {
                targetValue: 100,
                sd: 5,
                runSize: 20,
            };
            const result = generator.generateBatchData(config, 5);
            expect(result).toHaveLength(5);
            result.forEach(dataset => {
                expect(dataset.data).toHaveLength(20);
            });
        });
        it('每个批次应该有不同的数据', () => {
            // 通过生成两个不同种子的独立数据来验证
            const generator1 = new BasicDataGenerator_1.BasicDataGenerator(1000);
            const generator2 = new BasicDataGenerator_1.BasicDataGenerator(1234567);
            const config = {
                targetValue: 100,
                sd: 5,
                runSize: 50,
            };
            const result1 = generator1.generateQCData(config);
            const result2 = generator2.generateQCData(config);
            // 数据值应该不同（至少有一个点不同）
            const values1 = result1.data.map(d => d.value);
            const values2 = result2.data.map(d => d.value);
            // 检查至少有 5 个点不同（以 0.1 为容差）
            let differentCount = 0;
            for (let i = 0; i < values1.length; i++) {
                if (Math.abs(values1[i] - values2[i]) > 0.1) {
                    differentCount++;
                }
            }
            expect(differentCount).toBeGreaterThan(5);
        });
    });
    describe('generateQCData 便捷函数', () => {
        it('应该工作与静态函数', () => {
            const config = {
                targetValue: 100,
                sd: 5,
                runSize: 20,
            };
            const result = (0, BasicDataGenerator_1.generateQCData)(config, 12345);
            expect(result.data).toHaveLength(20);
            expect(result.statistics.count).toBe(20);
        });
    });
    describe('generateSingleDataPoint 便捷函数', () => {
        it('应该工作与静态函数', () => {
            const config = {
                targetValue: 100,
                sd: 5,
            };
            const value = (0, BasicDataGenerator_1.generateSingleDataPoint)(config, 12345);
            expect(typeof value).toBe('number');
        });
    });
    describe('可重现性', () => {
        it('相同种子应该产生相同的数据值', () => {
            const config = {
                targetValue: 100,
                sd: 5,
                runSize: 20,
            };
            // 第一次生成
            const generator1 = new BasicDataGenerator_1.BasicDataGenerator(99999);
            const result1 = generator1.generateQCData(config);
            // 第二次生成
            const generator2 = new BasicDataGenerator_1.BasicDataGenerator(99999);
            const result2 = generator2.generateQCData(config);
            // 只比较数据值，忽略时间戳
            expect(result1.data.map(d => d.value)).toEqual(result2.data.map(d => d.value));
            expect(result1.statistics).toEqual(result2.statistics);
        });
    });
    describe('边界情况', () => {
        it('应该处理零标准差', () => {
            const generator = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const config = {
                targetValue: 100,
                sd: 0,
                runSize: 5,
            };
            const result = generator.generateQCData(config);
            // 所有值都应该等于靶值
            result.data.forEach(d => {
                expect(d.value).toBe(100);
            });
        });
        it('应该处理单个数据点', () => {
            const generator = new BasicDataGenerator_1.BasicDataGenerator(12345);
            const config = {
                targetValue: 100,
                sd: 5,
                runSize: 1,
            };
            const result = generator.generateQCData(config);
            expect(result.data).toHaveLength(1);
            expect(result.statistics.count).toBe(1);
        });
    });
});
//# sourceMappingURL=data.generator.test.js.map