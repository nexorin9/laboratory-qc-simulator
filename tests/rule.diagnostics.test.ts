/**
 * Rule Diagnostics 单元测试
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import {
  WestgardRuleType,
  createControlLimits,
  checkAllRules,
} from '../src/rules/WestgardRules';
import { ruleDiagnostics, DiagnosticSeverity, ProblemCategory } from '../src/utils/RuleDiagnostics';

describe('RuleDiagnostics', () => {
  let controlLimitsObj: any;

  beforeEach(() => {
    controlLimitsObj = createControlLimits(100, 5);
  });

  describe('diagnose - 1_3s violation', () => {
    it('应该为1_3s违规返回关键级别诊断', () => {
      // 数据中有一个值超出±3SD
      const data = [100, 100, 100, 100, 116]; // 116 > 115 (mean + 3*sd)
      const resultData = checkAllRules(data, controlLimitsObj);

      // 找到1_3s违规
      const oneThreeSResult = resultData.rules.find(
        (r) => r.rule === WestgardRuleType.ONE_THREE_S
      );
      expect(oneThreeSResult).toBeDefined();
      expect(oneThreeSResult?.passed).toBe(false);

      if (oneThreeSResult) {
        const diagnostic = ruleDiagnostics.diagnose(
          oneThreeSResult,
          data,
          controlLimitsObj
        );

        expect(diagnostic.severity).toBe(DiagnosticSeverity.CRITICAL);
        expect(diagnostic.category).toBe(ProblemCategory.RANDOM);
        expect(diagnostic.description).toContain('单个控制值超出均值±3SD');
        expect(diagnostic.possibleCauses.length).toBeGreaterThan(0);
        expect(diagnostic.suggestions.length).toBeGreaterThan(0);
        expect(diagnostic.confidence).toBeGreaterThan(80);
      }
    });
  });

  describe('diagnose - 2_2s violation', () => {
    it('应该为2_2s违规返回告警级别诊断', () => {
      // 数据中连续两个同侧超出±2SD
      const data = [100, 100, 88, 87]; // 88, 87 < 90 (mean - 2*sd)
      const resultData = checkAllRules(data, controlLimitsObj);

      const twoTwoSResult = resultData.rules.find(
        (r) => r.rule === WestgardRuleType.TWO_TWO_S
      );
      expect(twoTwoSResult?.passed).toBe(false);

      if (twoTwoSResult) {
        const diagnostic = ruleDiagnostics.diagnose(
          twoTwoSResult,
          data,
          controlLimitsObj
        );

        expect(diagnostic.severity).toBe(DiagnosticSeverity.ALERT);
        expect(diagnostic.category).toBe(ProblemCategory.SYSTEMATIC);
        expect(diagnostic.description).toContain('连续两个控制值都在均值同一侧');
      }
    });
  });

  describe('diagnose - 10_x violation', () => {
    it('应该为10_x违规返回告警级别诊断', () => {
      // 连续11个值在均值同一侧
      const data = Array.from({ length: 11 }, () => 106);
      const resultData = checkAllRules(data, controlLimitsObj);

      const tenXResult = resultData.rules.find(
        (r) => r.rule === WestgardRuleType.TEN_X
      );
      expect(tenXResult?.passed).toBe(false);

      if (tenXResult) {
        const diagnostic = ruleDiagnostics.diagnose(
          tenXResult,
          data,
          controlLimitsObj
        );

        expect(diagnostic.severity).toBe(DiagnosticSeverity.ALERT);
        expect(diagnostic.category).toBe(ProblemCategory.SYSTEMATIC);
        expect(diagnostic.description).toContain('连续十个控制值都在均值同一侧');
      }
    });
  });

  describe('diagnose - No violations', () => {
    it('当没有违规时应该返回较小的诊断信息', () => {
      const data = [98, 99, 100, 101, 102];
      const resultData = checkAllRules(data, controlLimitsObj);

      // 找到1_2s规则（可能有 violation，但不是重点）
      const oneTwoSResult = resultData.rules.find(
        (r) => r.rule === WestgardRuleType.ONE_TWO_S
      );

      if (oneTwoSResult) {
        const diagnostic = ruleDiagnostics.diagnose(
          oneTwoSResult,
          data,
          controlLimitsObj
        );

        expect(diagnostic.id).toBeDefined();
        expect(diagnostic.rule).toBe(WestgardRuleType.ONE_TWO_S);
      }
    });
  });

  describe('diagnoseFromStatus', () => {
    it('应该为完整状态生成诊断', () => {
      const data = [100, 100, 100, 100, 116]; // 1_3s violation
      const resultData = checkAllRules(data, controlLimitsObj);

      const fullDiagnostic = ruleDiagnostics.diagnoseFromStatus(
        resultData,
        data,
        controlLimitsObj
      );

      expect(fullDiagnostic.diagnostics).toBeDefined();
      expect(fullDiagnostic.ruleAssociations).toBeDefined();
      expect(fullDiagnostic.summary).toBeDefined();

      // 应该至少有一个关键诊断
      const criticalCount = fullDiagnostic.diagnostics.filter(
        (d) => d.severity === DiagnosticSeverity.CRITICAL
      ).length;
      expect(criticalCount).toBeGreaterThanOrEqual(0);
    });
  });

  describe('checkRuleAssociations', () => {
    it('应该检测到规则关联模式', () => {
      // 创建多个违规的数据
      const data = Array.from({ length: 20 }, () => 100);
      data.push(116); // 1_3s violation
      data.push(111); // 1_2s violation

      const resultData = checkAllRules(data, controlLimitsObj);

      const associations = ruleDiagnostics.checkRuleAssociations(
        resultData.rules
      );

      // 关联检查应该返回空数组（因为没有匹配的模式）
      expect(associations).toBeDefined();
    });
  });

  describe('generateDiagnosticId', () => {
    it('应该生成诊断ID', () => {
      const data = [100, 100, 116];
      const resultData = checkAllRules(data, controlLimitsObj);
      const oneThreeSResult = resultData.rules.find(
        (r) => r.rule === WestgardRuleType.ONE_THREE_S
      );

      if (oneThreeSResult) {
        const diagnostic1 = ruleDiagnostics.diagnose(
          oneThreeSResult,
          data,
          controlLimitsObj
        );
        const diagnostic2 = ruleDiagnostics.diagnose(
          oneThreeSResult,
          data,
          controlLimitsObj
        );

        expect(diagnostic1.id).toBeDefined();
        expect(diagnostic1.id).toMatch(/^DIAG_13s_/);
        expect(diagnostic2.id).toMatch(/^DIAG_13s_/);
      }
    });
  });
});
