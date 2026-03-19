"use strict";
/**
 * Westgard Rules 单元测试
 */
Object.defineProperty(exports, "__esModule", { value: true });
const globals_1 = require("@jest/globals");
const WestgardRules_1 = require("../src/rules/WestgardRules");
(0, globals_1.describe)('WestgardRules', () => {
    let controlLimits;
    (0, globals_1.beforeEach)(() => {
        controlLimits = (0, WestgardRules_1.createControlLimits)(100, 5);
    });
    (0, globals_1.describe)('getSide', () => {
        (0, globals_1.it)('应该正确判断值在均值的哪一侧', () => {
            (0, globals_1.expect)((0, WestgardRules_1.getSide)(100, 100)).toBe('equal');
            (0, globals_1.expect)((0, WestgardRules_1.getSide)(95, 100)).toBe('left');
            (0, globals_1.expect)((0, WestgardRules_1.getSide)(105, 100)).toBe('right');
            (0, globals_1.expect)((0, WestgardRules_1.getSide)(90, 100)).toBe('left');
            (0, globals_1.expect)((0, WestgardRules_1.getSide)(110, 100)).toBe('right');
        });
    });
    (0, globals_1.describe)('createControlLimits', () => {
        (0, globals_1.it)('应该正确计算控制限', () => {
            const limits = (0, WestgardRules_1.createControlLimits)(100, 5);
            (0, globals_1.expect)(limits.mean).toBe(100);
            (0, globals_1.expect)(limits.sd).toBe(5);
            (0, globals_1.expect)(limits.limits.oneSD).toEqual([95, 105]);
            (0, globals_1.expect)(limits.limits.twoSD).toEqual([90, 110]);
            (0, globals_1.expect)(limits.limits.threeSD).toEqual([85, 115]);
        });
    });
    (0, globals_1.describe)('WestgardRuleType', () => {
        (0, globals_1.it)('应该包含所有规则类型', () => {
            (0, globals_1.expect)(WestgardRules_1.WestgardRuleType.ONE_TWO_S).toBe('1_2s');
            (0, globals_1.expect)(WestgardRules_1.WestgardRuleType.ONE_THREE_S).toBe('1_3s');
            (0, globals_1.expect)(WestgardRules_1.WestgardRuleType.TWO_TWO_S).toBe('2_2s');
            (0, globals_1.expect)(WestgardRules_1.WestgardRuleType.R_FOUR_S).toBe('R_4s');
            (0, globals_1.expect)(WestgardRules_1.WestgardRuleType.FOUR_ONE_S).toBe('4_1s');
            (0, globals_1.expect)(WestgardRules_1.WestgardRuleType.TEN_X).toBe('10_x');
        });
    });
    (0, globals_1.describe)('checkSingleRule - 1_2s', () => {
        (0, globals_1.it)('当值在±2SD内时应该通过', () => {
            const data = [98, 99, 100, 101, 102]; // 都在 90-110 范围内
            const result = (0, WestgardRules_1.checkSingleRule)(WestgardRules_1.WestgardRuleType.ONE_TWO_S, data, controlLimits);
            (0, globals_1.expect)(result.rule).toBe(WestgardRules_1.WestgardRuleType.ONE_TWO_S);
            (0, globals_1.expect)(result.passed).toBe(true);
            (0, globals_1.expect)(result.violations).toEqual([]);
        });
        (0, globals_1.it)('当值超出±2SD时应该检测到违规', () => {
            const data = [100, 100, 111]; // 111 > 110 (mean + 2*sd)
            const result = (0, WestgardRules_1.checkSingleRule)(WestgardRules_1.WestgardRuleType.ONE_TWO_S, data, controlLimits);
            (0, globals_1.expect)(result.passed).toBe(false);
            (0, globals_1.expect)(result.violations).toEqual([2]);
        });
    });
    (0, globals_1.describe)('checkSingleRule - 1_3s', () => {
        (0, globals_1.it)('当值在±3SD内时应该通过', () => {
            const data = [90, 95, 100, 105, 110]; // 都在 85-115 范围内
            const result = (0, WestgardRules_1.checkSingleRule)(WestgardRules_1.WestgardRuleType.ONE_THREE_S, data, controlLimits);
            (0, globals_1.expect)(result.passed).toBe(true);
            (0, globals_1.expect)(result.violations).toEqual([]);
        });
        (0, globals_1.it)('当值超出±3SD时应该检测到违规', () => {
            const data = [100, 100, 84]; // 84 < 85 (mean - 3*sd)
            const result = (0, WestgardRules_1.checkSingleRule)(WestgardRules_1.WestgardRuleType.ONE_THREE_S, data, controlLimits);
            (0, globals_1.expect)(result.passed).toBe(false);
            (0, globals_1.expect)(result.violations).toEqual([2]);
        });
    });
    (0, globals_1.describe)('checkSingleRule - 2_2s', () => {
        (0, globals_1.it)('当没有连续两个同侧超出±2SD时应该通过', () => {
            // 数据交替在均值两侧
            const data = [98, 102, 98, 102, 98];
            const result = (0, WestgardRules_1.checkSingleRule)(WestgardRules_1.WestgardRuleType.TWO_TWO_S, data, controlLimits);
            (0, globals_1.expect)(result.passed).toBe(true);
        });
        (0, globals_1.it)('连续两个同侧超出±2SD应该触发违规', () => {
            // 最后两个值都在均值左侧且超出±2SD
            // mean=100, sd=5, 2*sd=10, twoSD lower = 90
            const data = [100, 100, 88, 87]; // 88, 87 < 90 且在左侧
            const result = (0, WestgardRules_1.checkSingleRule)(WestgardRules_1.WestgardRuleType.TWO_TWO_S, data, controlLimits);
            (0, globals_1.expect)(result.passed).toBe(false);
        });
    });
    (0, globals_1.describe)('checkSingleRule - R_4s', () => {
        (0, globals_1.it)('当差值小于4SD时应该通过', () => {
            const data = [100, 102, 98, 101, 99];
            const result = (0, WestgardRules_1.checkSingleRule)(WestgardRules_1.WestgardRuleType.R_FOUR_S, data, controlLimits);
            (0, globals_1.expect)(result.passed).toBe(true);
            (0, globals_1.expect)(result.message).toBe('R_4s: 通过');
        });
        (0, globals_1.it)('当差值大于4SD时应该检测到违规', () => {
            // 差值为 22 > 4*5 = 20
            const data = [100, 122];
            const result = (0, WestgardRules_1.checkSingleRule)(WestgardRules_1.WestgardRuleType.R_FOUR_S, data, controlLimits);
            (0, globals_1.expect)(result.passed).toBe(false);
            (0, globals_1.expect)(result.violations).toEqual([0, 1]);
        });
    });
    (0, globals_1.describe)('checkSingleRule - 4_1s', () => {
        (0, globals_1.it)('当没有连续4次同侧超出±1SD时应该通过', () => {
            const data = [98, 102, 98, 102, 98, 102];
            const result = (0, WestgardRules_1.checkSingleRule)(WestgardRules_1.WestgardRuleType.FOUR_ONE_S, data, controlLimits);
            (0, globals_1.expect)(result.passed).toBe(true);
        });
        (0, globals_1.it)('当连续4次同侧超出±1SD时应该检测到违规', () => {
            // 连续5个在均值右侧且超出±1SD
            // mean=100, sd=5, 1*sd upper = 105
            const data = [100, 100, 100, 106, 107, 108, 109];
            const result = (0, WestgardRules_1.checkSingleRule)(WestgardRules_1.WestgardRuleType.FOUR_ONE_S, data, controlLimits);
            (0, globals_1.expect)(result.passed).toBe(false);
        });
    });
    (0, globals_1.describe)('checkSingleRule - 10_x', () => {
        (0, globals_1.it)('当没有连续10次同侧时应该通过', () => {
            const data = Array.from({ length: 15 }, (_, i) => (i % 2 === 0 ? 95 : 105));
            const result = (0, WestgardRules_1.checkSingleRule)(WestgardRules_1.WestgardRuleType.TEN_X, data, controlLimits);
            (0, globals_1.expect)(result.passed).toBe(true);
        });
        (0, globals_1.it)('当连续10次同侧时应该检测到违规', () => {
            // 连续11个在均值右侧
            // mean=100, sd=5, 1*sd upper = 105
            const data = Array.from({ length: 11 }, () => 106);
            const result = (0, WestgardRules_1.checkSingleRule)(WestgardRules_1.WestgardRuleType.TEN_X, data, controlLimits);
            (0, globals_1.expect)(result.passed).toBe(false);
            (0, globals_1.expect)(result.violations.length).toBe(11);
        });
    });
    (0, globals_1.describe)('checkAllRules', () => {
        (0, globals_1.it)('当所有数据都在控制限内时应该返回in_control状态', () => {
            // 使用固定值确保数据都在控制限内（均值 100，SD 5，控制限 90-110）
            const data = [98, 99, 100, 101, 102, 97, 99, 100, 101, 103,
                98, 99, 100, 101, 102, 97, 99, 100, 101, 103];
            const result = (0, WestgardRules_1.checkAllRules)(data, controlLimits);
            (0, globals_1.expect)(result.status).toBe('in_control');
            (0, globals_1.expect)(result.anyViolations).toBe(false);
            (0, globals_1.expect)(result.violationCount).toBe(0);
        });
        (0, globals_1.it)('当有1_3s违规时应该返回out_of_control状态', () => {
            const data = [...Array.from({ length: 19 }, () => 100), 116];
            const result = (0, WestgardRules_1.checkAllRules)(data, controlLimits);
            (0, globals_1.expect)(result.status).toBe('out_of_control');
            (0, globals_1.expect)(result.anyViolations).toBe(true);
        });
        (0, globals_1.it)('当只有警告规则违规时应该返回warning状态', () => {
            // 只有 1_2s 违规
            const data = [...Array.from({ length: 19 }, () => 100), 111]; // 111 > 110 (mean + 2*sd)
            const result = (0, WestgardRules_1.checkAllRules)(data, controlLimits);
            (0, globals_1.expect)(result.status).toBe('warning');
            (0, globals_1.expect)(result.anyViolations).toBe(true);
        });
        (0, globals_1.it)('应该检查所有6个规则', () => {
            const data = Array.from({ length: 20 }, () => 100);
            const result = (0, WestgardRules_1.checkAllRules)(data, controlLimits);
            (0, globals_1.expect)(result.rules.length).toBe(6);
            (0, globals_1.expect)(result.lastRun).toBe(20);
        });
    });
    (0, globals_1.describe)('checkValue', () => {
        (0, globals_1.it)('应该正确检测新值是否违反规则', () => {
            const history = Array.from({ length: 10 }, () => 100);
            const newValue = 116;
            const results = (0, WestgardRules_1.checkValue)(newValue, history, controlLimits);
            // 应该检测到 1_3s 违规
            const oneThreeSResult = results.find(r => r.rule === WestgardRules_1.WestgardRuleType.ONE_THREE_S);
            (0, globals_1.expect)(oneThreeSResult?.passed).toBe(false);
        });
    });
});
//# sourceMappingURL=westgard.rules.test.js.map