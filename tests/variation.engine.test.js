"use strict";
/**
 * VariationEngine 单元测试
 *
 * 验证变异模拟引擎的功能正确性
 */
Object.defineProperty(exports, "__esModule", { value: true });
const VariationEngine_1 = require("../src/generators/VariationEngine");
describe('VariationEngine', () => {
    let engine;
    beforeEach(() => {
        engine = new VariationEngine_1.VariationEngine(() => 0.5); // 使用固定值确保可重现性
    });
    describe('addRandomVariation', () => {
        it('应该添加随机波动到数据', () => {
            const data = [100, 100, 100, 100, 100];
            const result = engine.addRandomVariation(data, 1);
            // 由于使用固定随机数 0.5，结果应该是可预测的
            // Z = 0（来自 Box-Muller，当 u1=0.5, u2=0.5）
            expect(result).not.toEqual(data);
            expect(result).toHaveLength(5);
        });
        it('应该控制变异幅度', () => {
            const data = [100, 100, 100];
            const resultSmall = engine.addRandomVariation(data, 0.5);
            const resultLarge = engine.addRandomVariation(data, 2);
            // 幅度越大，变化应该越大
            const spreadSmall = Math.max(...resultSmall) - Math.min(...resultSmall);
            const spreadLarge = Math.max(...resultLarge) - Math.min(...resultLarge);
            expect(spreadLarge).toBeGreaterThanOrEqual(spreadSmall);
        });
        it('应该保持原始数据长度', () => {
            const data = Array.from({ length: 50 }, () => 100);
            const result = engine.addRandomVariation(data, 1);
            expect(result).toHaveLength(50);
        });
    });
    describe('addTrendVariation', () => {
        it('应该添加向上趋势', () => {
            const data = [100, 100, 100, 100, 100];
            const result = engine.addTrendVariation(data, 0.5, 0);
            // 检查趋势：每个点应该比前一个点大 0.5
            for (let i = 1; i < result.length; i++) {
                expect(result[i] - result[i - 1]).toBeCloseTo(0.5);
            }
        });
        it('应该添加向下趋势', () => {
            const data = [100, 100, 100, 100];
            const result = engine.addTrendVariation(data, -0.5, 0);
            for (let i = 1; i < result.length; i++) {
                expect(result[i] - result[i - 1]).toBeCloseTo(-0.5);
            }
        });
        it('应该支持从指定点开始趋势', () => {
            const data = [100, 100, 100, 100, 100];
            const result = engine.addTrendVariation(data, 1, 2);
            // 前两个点应该不变
            expect(result[0]).toBe(100);
            expect(result[1]).toBe(100);
            // 从第3个点开始有趋势
            expect(result[2]).toBe(100); // (2-2) * 1 = 0
            expect(result[3]).toBe(101); // (3-2) * 1 = 1
            expect(result[4]).toBe(102); // (4-2) * 1 = 2
        });
        it('默认从第一个点开始趋势', () => {
            const data = [100, 100, 100];
            const result = engine.addTrendVariation(data, 1);
            expect(result[0]).toBe(100);
            expect(result[1]).toBe(101);
            expect(result[2]).toBe(102);
        });
    });
    describe('addCycleVariation', () => {
        it('应该添加正弦周期波动', () => {
            const data = Array.from({ length: 40 }, () => 100);
            const result = engine.addCycleVariation(data, 1, 20, 0);
            // 检查周期性：每 20 个点应该重复模式
            expect(result[0]).toBeCloseTo(result[20], 5);
            expect(result[1]).toBeCloseTo(result[21], 5);
        });
        it('应该支持指定周期幅度', () => {
            const data = Array.from({ length: 100 }, () => 100);
            const resultSmall = engine.addCycleVariation(data, 1, 20, 0);
            const resultLarge = engine.addCycleVariation(data, 2, 20, 0);
            // 计算振幅（最大值 - 最小值）
            const amplitudeSmall = Math.max(...resultSmall) - Math.min(...resultSmall);
            const amplitudeLarge = Math.max(...resultLarge) - Math.min(...resultLarge);
            expect(amplitudeLarge).toBeGreaterThanOrEqual(amplitudeSmall);
        });
        it('应该支持从指定点开始周期', () => {
            const data = [100, 100, 100, 100, 100];
            const result = engine.addCycleVariation(data, 1, 4, 2);
            // 前两个点应该不变
            expect(result[0]).toBe(100);
            expect(result[1]).toBe(100);
            // 从第3个点开始有周期性
            // sin(0) = 0, sin(PI/2) = 1, sin(PI) = 0, sin(3PI/2) = -1
            expect(result[2]).toBe(100); // sin(0) = 0
            expect(result[3]).toBeCloseTo(101, 5); // sin(PI/2) = 1
            expect(result[4]).toBeCloseTo(100, 5); // sin(PI) = 0
        });
    });
    describe('addShiftVariation', () => {
        it('应该添加阶跃式偏移', () => {
            const data = [100, 100, 100, 100, 100];
            const result = engine.addShiftVariation(data, 5, 2);
            // 前两个点应该不变
            expect(result[0]).toBe(100);
            expect(result[1]).toBe(100);
            // 从第3个点开始偏移 5
            expect(result[2]).toBe(105);
            expect(result[3]).toBe(105);
            expect(result[4]).toBe(105);
        });
        it('应该支持负向偏移', () => {
            const data = [100, 100, 100];
            const result = engine.addShiftVariation(data, -3, 1);
            expect(result[0]).toBe(100);
            expect(result[1]).toBe(97);
            expect(result[2]).toBe(97);
        });
        it('默认从第一个点开始偏移', () => {
            const data = [100, 100, 100];
            const result = engine.addShiftVariation(data, 2);
            expect(result[0]).toBe(102);
            expect(result[1]).toBe(102);
            expect(result[2]).toBe(102);
        });
    });
    describe('addDriftVariation', () => {
        it('应该添加缓慢漂移', () => {
            const data = [100, 100, 100, 100, 100];
            const result = engine.addDriftVariation(data, 1, 0);
            // 漂移是累积的：1, 2, 3, 4, 5
            expect(result[0]).toBe(101);
            expect(result[1]).toBe(102);
            expect(result[2]).toBe(103);
            expect(result[3]).toBe(104);
            expect(result[4]).toBe(105);
        });
        it('应该支持小的漂移速率', () => {
            const data = [100, 100, 100];
            const result = engine.addDriftVariation(data, 0.5, 0);
            expect(result[0]).toBe(100.5);
            expect(result[1]).toBe(101);
            expect(result[2]).toBe(101.5);
        });
        it('应该支持从指定点开始漂移', () => {
            const data = [100, 100, 100, 100];
            const result = engine.addDriftVariation(data, 1, 2);
            expect(result[0]).toBe(100);
            expect(result[1]).toBe(100);
            expect(result[2]).toBe(101); // 第一个漂移点
            expect(result[3]).toBe(102);
        });
    });
    describe('applyVariations', () => {
        it('应该按顺序应用多个变异', () => {
            const data = [100, 100, 100, 100, 100];
            const variations = [
                { type: VariationEngine_1.VariationType.SHIFT, amplitude: 5, startPoint: 2 },
                { type: VariationEngine_1.VariationType.TREND, amplitude: 0, slope: 1, startPoint: 2 }, // 从索引2开始趋势
            ];
            const result = engine.applyVariations(data, variations);
            // 前两个点：只有原始值
            expect(result[0]).toBe(100);
            expect(result[1]).toBe(100);
            // 第3个点：偏移 5 + 趋势 0
            expect(result[2]).toBe(105);
            // 第4个点：偏移 5 + 趋势 1
            expect(result[3]).toBe(106);
            // 第5个点：偏移 5 + 趋势 2
            expect(result[4]).toBe(107);
        });
        it('应该处理空变异数组', () => {
            const data = [100, 100, 100];
            const result = engine.applyVariations(data, []);
            expect(result).toEqual(data);
        });
        it('应该能够添加周期和随机变异', () => {
            const data = Array.from({ length: 100 }, () => 100);
            const variations = [
                { type: VariationEngine_1.VariationType.CYCLE, amplitude: 2, period: 20 },
                { type: VariationEngine_1.VariationType.RANDOM, amplitude: 0.5 },
            ];
            const result = engine.applyVariations(data, variations);
            // 应该有周期性
            expect(result[0]).not.toBe(100); // 有周期和随机变异
            expect(result).toHaveLength(100);
        });
    });
    describe('createVariationEngine 便捷函数', () => {
        it('应该创建 VariationEngine 实例', () => {
            const engine = (0, VariationEngine_1.createVariationEngine)();
            expect(engine).toBeInstanceOf(VariationEngine_1.VariationEngine);
        });
    });
    describe('generateVariatedData 便捷函数', () => {
        it('应该生成变异后的数据', () => {
            const baseData = [100, 100, 100, 100, 100];
            const variations = [{ type: VariationEngine_1.VariationType.SHIFT, amplitude: 5, startPoint: 2 }];
            const result = (0, VariationEngine_1.generateVariatedData)(baseData, variations);
            expect(result[2]).toBe(105);
            expect(result[3]).toBe(105);
        });
    });
    describe('边界情况', () => {
        it('应该处理空数组', () => {
            const result = engine.addRandomVariation([], 1);
            expect(result).toEqual([]);
        });
        it('应该处理单个数据点', () => {
            const result = engine.addTrendVariation([100], 1, 0);
            expect(result).toEqual([100]);
        });
        it('应该处理零幅度变异', () => {
            const data = [100, 100, 100];
            const result = engine.addRandomVariation(data, 0);
            // 即使幅度为 0，随机变换可能仍有微小差异
            // 检查结果与原数组相似
            expect(Math.abs(result[0] - 100)).toBeLessThan(0.0001);
        });
    });
    describe('可重现性', () => {
        it('shift 变异应该产生可重现的结果', () => {
            const data = [100, 100, 100, 100, 100];
            const variations = [
                { type: VariationEngine_1.VariationType.SHIFT, amplitude: 5, startPoint: 2 },
            ];
            const engine1 = new VariationEngine_1.VariationEngine();
            const engine2 = new VariationEngine_1.VariationEngine();
            const result1 = engine1.applyVariations(data, variations);
            const result2 = engine2.applyVariations(data, variations);
            expect(result1).toEqual(result2);
        });
    });
});
//# sourceMappingURL=variation.engine.test.js.map