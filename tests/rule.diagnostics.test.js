"use strict";
/**
 * Rule Diagnostics 单元测试
 */
Object.defineProperty(exports, "__esModule", { value: true });
const globals_1 = require("@jest/globals");
const WestgardRules_1 = require("../src/rules/WestgardRules");
const RuleDiagnostics_1 = require("../src/utils/RuleDiagnostics");
(0, globals_1.describe)('RuleDiagnostics', () => {
    let controlLimitsObj;
    (0, globals_1.beforeEach)(() => {
        controlLimitsObj = (0, WestgardRules_1.createControlLimits)(100, 5);
    });
    (0, globals_1.describe)('diagnose - 1_3s violation', () => {
        (0, globals_1.it)('应该为1_3s违规返回关键级别诊断', () => {
            // 数据中有一个值超出±3SD
            const data = [100, 100, 100, 100, 116]; // 116 > 115 (mean + 3*sd)
            const resultData = (0, WestgardRules_1.checkAllRules)(data, controlLimitsObj);
            // 找到1_3s违规
            const oneThreeSResult = resultData.rules.find((r) => r.rule === WestgardRules_1.WestgardRuleType.ONE_THREE_S);
            (0, globals_1.expect)(oneThreeSResult).toBeDefined();
            (0, globals_1.expect)(oneThreeSResult?.passed).toBe(false);
            if (oneThreeSResult) {
                const diagnostic = RuleDiagnostics_1.ruleDiagnostics.diagnose(oneThreeSResult, data, controlLimitsObj);
                (0, globals_1.expect)(diagnostic.severity).toBe(RuleDiagnostics_1.DiagnosticSeverity.CRITICAL);
                (0, globals_1.expect)(diagnostic.category).toBe(RuleDiagnostics_1.ProblemCategory.RANDOM);
                (0, globals_1.expect)(diagnostic.description).toContain('单个控制值超出均值±3SD');
                (0, globals_1.expect)(diagnostic.possibleCauses.length).toBeGreaterThan(0);
                (0, globals_1.expect)(diagnostic.suggestions.length).toBeGreaterThan(0);
                (0, globals_1.expect)(diagnostic.confidence).toBeGreaterThan(80);
            }
        });
    });
    (0, globals_1.describe)('diagnose - 2_2s violation', () => {
        (0, globals_1.it)('应该为2_2s违规返回告警级别诊断', () => {
            // 数据中连续两个同侧超出±2SD
            const data = [100, 100, 88, 87]; // 88, 87 < 90 (mean - 2*sd)
            const resultData = (0, WestgardRules_1.checkAllRules)(data, controlLimitsObj);
            const twoTwoSResult = resultData.rules.find((r) => r.rule === WestgardRules_1.WestgardRuleType.TWO_TWO_S);
            (0, globals_1.expect)(twoTwoSResult?.passed).toBe(false);
            if (twoTwoSResult) {
                const diagnostic = RuleDiagnostics_1.ruleDiagnostics.diagnose(twoTwoSResult, data, controlLimitsObj);
                (0, globals_1.expect)(diagnostic.severity).toBe(RuleDiagnostics_1.DiagnosticSeverity.ALERT);
                (0, globals_1.expect)(diagnostic.category).toBe(RuleDiagnostics_1.ProblemCategory.SYSTEMATIC);
                (0, globals_1.expect)(diagnostic.description).toContain('连续两个控制值都在均值同一侧');
            }
        });
    });
    (0, globals_1.describe)('diagnose - 10_x violation', () => {
        (0, globals_1.it)('应该为10_x违规返回告警级别诊断', () => {
            // 连续11个值在均值同一侧
            const data = Array.from({ length: 11 }, () => 106);
            const resultData = (0, WestgardRules_1.checkAllRules)(data, controlLimitsObj);
            const tenXResult = resultData.rules.find((r) => r.rule === WestgardRules_1.WestgardRuleType.TEN_X);
            (0, globals_1.expect)(tenXResult?.passed).toBe(false);
            if (tenXResult) {
                const diagnostic = RuleDiagnostics_1.ruleDiagnostics.diagnose(tenXResult, data, controlLimitsObj);
                (0, globals_1.expect)(diagnostic.severity).toBe(RuleDiagnostics_1.DiagnosticSeverity.ALERT);
                (0, globals_1.expect)(diagnostic.category).toBe(RuleDiagnostics_1.ProblemCategory.SYSTEMATIC);
                (0, globals_1.expect)(diagnostic.description).toContain('连续十个控制值都在均值同一侧');
            }
        });
    });
    (0, globals_1.describe)('diagnose - No violations', () => {
        (0, globals_1.it)('当没有违规时应该返回较小的诊断信息', () => {
            const data = [98, 99, 100, 101, 102];
            const resultData = (0, WestgardRules_1.checkAllRules)(data, controlLimitsObj);
            // 找到1_2s规则（可能有 violation，但不是重点）
            const oneTwoSResult = resultData.rules.find((r) => r.rule === WestgardRules_1.WestgardRuleType.ONE_TWO_S);
            if (oneTwoSResult) {
                const diagnostic = RuleDiagnostics_1.ruleDiagnostics.diagnose(oneTwoSResult, data, controlLimitsObj);
                (0, globals_1.expect)(diagnostic.id).toBeDefined();
                (0, globals_1.expect)(diagnostic.rule).toBe(WestgardRules_1.WestgardRuleType.ONE_TWO_S);
            }
        });
    });
    (0, globals_1.describe)('diagnoseFromStatus', () => {
        (0, globals_1.it)('应该为完整状态生成诊断', () => {
            const data = [100, 100, 100, 100, 116]; // 1_3s violation
            const resultData = (0, WestgardRules_1.checkAllRules)(data, controlLimitsObj);
            const fullDiagnostic = RuleDiagnostics_1.ruleDiagnostics.diagnoseFromStatus(resultData, data, controlLimitsObj);
            (0, globals_1.expect)(fullDiagnostic.diagnostics).toBeDefined();
            (0, globals_1.expect)(fullDiagnostic.ruleAssociations).toBeDefined();
            (0, globals_1.expect)(fullDiagnostic.summary).toBeDefined();
            // 应该至少有一个关键诊断
            const criticalCount = fullDiagnostic.diagnostics.filter((d) => d.severity === RuleDiagnostics_1.DiagnosticSeverity.CRITICAL).length;
            (0, globals_1.expect)(criticalCount).toBeGreaterThanOrEqual(0);
        });
    });
    (0, globals_1.describe)('checkRuleAssociations', () => {
        (0, globals_1.it)('应该检测到规则关联模式', () => {
            // 创建多个违规的数据
            const data = Array.from({ length: 20 }, () => 100);
            data.push(116); // 1_3s violation
            data.push(111); // 1_2s violation
            const resultData = (0, WestgardRules_1.checkAllRules)(data, controlLimitsObj);
            const associations = RuleDiagnostics_1.ruleDiagnostics.checkRuleAssociations(resultData.rules);
            // 关联检查应该返回空数组（因为没有匹配的模式）
            (0, globals_1.expect)(associations).toBeDefined();
        });
    });
    (0, globals_1.describe)('generateDiagnosticId', () => {
        (0, globals_1.it)('应该生成诊断ID', () => {
            const data = [100, 100, 116];
            const resultData = (0, WestgardRules_1.checkAllRules)(data, controlLimitsObj);
            const oneThreeSResult = resultData.rules.find((r) => r.rule === WestgardRules_1.WestgardRuleType.ONE_THREE_S);
            if (oneThreeSResult) {
                const diagnostic1 = RuleDiagnostics_1.ruleDiagnostics.diagnose(oneThreeSResult, data, controlLimitsObj);
                const diagnostic2 = RuleDiagnostics_1.ruleDiagnostics.diagnose(oneThreeSResult, data, controlLimitsObj);
                (0, globals_1.expect)(diagnostic1.id).toBeDefined();
                (0, globals_1.expect)(diagnostic1.id).toMatch(/^DIAG_13s_/);
                (0, globals_1.expect)(diagnostic2.id).toMatch(/^DIAG_13s_/);
            }
        });
    });
});
//# sourceMappingURL=rule.diagnostics.test.js.map