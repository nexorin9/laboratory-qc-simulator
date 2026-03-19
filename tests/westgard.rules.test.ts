/**
 * Westgard Rules 单元测试
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import {
  WestgardRuleType,
  createControlLimits,
  checkSingleRule,
  checkAllRules,
  checkValue,
  getSide,
  ControlLimits,
} from '../src/rules/WestgardRules';

describe('WestgardRules', () => {
  let controlLimits: ControlLimits;

  beforeEach(() => {
    controlLimits = createControlLimits(100, 5);
  });

  describe('getSide', () => {
    it('应该正确判断值在均值的哪一侧', () => {
      expect(getSide(100, 100)).toBe('equal');
      expect(getSide(95, 100)).toBe('left');
      expect(getSide(105, 100)).toBe('right');
      expect(getSide(90, 100)).toBe('left');
      expect(getSide(110, 100)).toBe('right');
    });
  });

  describe('createControlLimits', () => {
    it('应该正确计算控制限', () => {
      const limits = createControlLimits(100, 5);

      expect(limits.mean).toBe(100);
      expect(limits.sd).toBe(5);
      expect(limits.limits.oneSD).toEqual([95, 105]);
      expect(limits.limits.twoSD).toEqual([90, 110]);
      expect(limits.limits.threeSD).toEqual([85, 115]);
    });
  });

  describe('WestgardRuleType', () => {
    it('应该包含所有规则类型', () => {
      expect(WestgardRuleType.ONE_TWO_S).toBe('1_2s');
      expect(WestgardRuleType.ONE_THREE_S).toBe('1_3s');
      expect(WestgardRuleType.TWO_TWO_S).toBe('2_2s');
      expect(WestgardRuleType.R_FOUR_S).toBe('R_4s');
      expect(WestgardRuleType.FOUR_ONE_S).toBe('4_1s');
      expect(WestgardRuleType.TEN_X).toBe('10_x');
    });
  });

  describe('checkSingleRule - 1_2s', () => {
    it('当值在±2SD内时应该通过', () => {
      const data = [98, 99, 100, 101, 102]; // 都在 90-110 范围内
      const result = checkSingleRule(WestgardRuleType.ONE_TWO_S, data, controlLimits);

      expect(result.rule).toBe(WestgardRuleType.ONE_TWO_S);
      expect(result.passed).toBe(true);
      expect(result.violations).toEqual([]);
    });

    it('当值超出±2SD时应该检测到违规', () => {
      const data = [100, 100, 111]; // 111 > 110 (mean + 2*sd)
      const result = checkSingleRule(WestgardRuleType.ONE_TWO_S, data, controlLimits);

      expect(result.passed).toBe(false);
      expect(result.violations).toEqual([2]);
    });
  });

  describe('checkSingleRule - 1_3s', () => {
    it('当值在±3SD内时应该通过', () => {
      const data = [90, 95, 100, 105, 110]; // 都在 85-115 范围内
      const result = checkSingleRule(WestgardRuleType.ONE_THREE_S, data, controlLimits);

      expect(result.passed).toBe(true);
      expect(result.violations).toEqual([]);
    });

    it('当值超出±3SD时应该检测到违规', () => {
      const data = [100, 100, 84]; // 84 < 85 (mean - 3*sd)
      const result = checkSingleRule(WestgardRuleType.ONE_THREE_S, data, controlLimits);

      expect(result.passed).toBe(false);
      expect(result.violations).toEqual([2]);
    });
  });

  describe('checkSingleRule - 2_2s', () => {
    it('当没有连续两个同侧超出±2SD时应该通过', () => {
      // 数据交替在均值两侧
      const data = [98, 102, 98, 102, 98];
      const result = checkSingleRule(WestgardRuleType.TWO_TWO_S, data, controlLimits);

      expect(result.passed).toBe(true);
    });

    it('连续两个同侧超出±2SD应该触发违规', () => {
      // 最后两个值都在均值左侧且超出±2SD
      // mean=100, sd=5, 2*sd=10, twoSD lower = 90
      const data = [100, 100, 88, 87]; // 88, 87 < 90 且在左侧
      const result = checkSingleRule(WestgardRuleType.TWO_TWO_S, data, controlLimits);

      expect(result.passed).toBe(false);
    });
  });

  describe('checkSingleRule - R_4s', () => {
    it('当差值小于4SD时应该通过', () => {
      const data = [100, 102, 98, 101, 99];
      const result = checkSingleRule(WestgardRuleType.R_FOUR_S, data, controlLimits);

      expect(result.passed).toBe(true);
      expect(result.message).toBe('R_4s: 通过');
    });

    it('当差值大于4SD时应该检测到违规', () => {
      // 差值为 22 > 4*5 = 20
      const data = [100, 122];
      const result = checkSingleRule(WestgardRuleType.R_FOUR_S, data, controlLimits);

      expect(result.passed).toBe(false);
      expect(result.violations).toEqual([0, 1]);
    });
  });

  describe('checkSingleRule - 4_1s', () => {
    it('当没有连续4次同侧超出±1SD时应该通过', () => {
      const data = [98, 102, 98, 102, 98, 102];
      const result = checkSingleRule(WestgardRuleType.FOUR_ONE_S, data, controlLimits);

      expect(result.passed).toBe(true);
    });

    it('当连续4次同侧超出±1SD时应该检测到违规', () => {
      // 连续5个在均值右侧且超出±1SD
      // mean=100, sd=5, 1*sd upper = 105
      const data = [100, 100, 100, 106, 107, 108, 109];
      const result = checkSingleRule(WestgardRuleType.FOUR_ONE_S, data, controlLimits);

      expect(result.passed).toBe(false);
    });
  });

  describe('checkSingleRule - 10_x', () => {
    it('当没有连续10次同侧时应该通过', () => {
      const data = Array.from({ length: 15 }, (_, i) => (i % 2 === 0 ? 95 : 105));
      const result = checkSingleRule(WestgardRuleType.TEN_X, data, controlLimits);

      expect(result.passed).toBe(true);
    });

    it('当连续10次同侧时应该检测到违规', () => {
      // 连续11个在均值右侧
      // mean=100, sd=5, 1*sd upper = 105
      const data = Array.from({ length: 11 }, () => 106);
      const result = checkSingleRule(WestgardRuleType.TEN_X, data, controlLimits);

      expect(result.passed).toBe(false);
      expect(result.violations.length).toBe(11);
    });
  });

  describe('checkAllRules', () => {
    it('当所有数据都在控制限内时应该返回in_control状态', () => {
      // 使用固定值确保数据都在控制限内（均值 100，SD 5，控制限 90-110）
      const data = [98, 99, 100, 101, 102, 97, 99, 100, 101, 103,
                    98, 99, 100, 101, 102, 97, 99, 100, 101, 103];
      const result = checkAllRules(data, controlLimits);

      expect(result.status).toBe('in_control');
      expect(result.anyViolations).toBe(false);
      expect(result.violationCount).toBe(0);
    });

    it('当有1_3s违规时应该返回out_of_control状态', () => {
      const data = [...Array.from({ length: 19 }, () => 100), 116];
      const result = checkAllRules(data, controlLimits);

      expect(result.status).toBe('out_of_control');
      expect(result.anyViolations).toBe(true);
    });

    it('当只有警告规则违规时应该返回warning状态', () => {
      // 只有 1_2s 违规
      const data = [...Array.from({ length: 19 }, () => 100), 111]; // 111 > 110 (mean + 2*sd)
      const result = checkAllRules(data, controlLimits);

      expect(result.status).toBe('warning');
      expect(result.anyViolations).toBe(true);
    });

    it('应该检查所有6个规则', () => {
      const data = Array.from({ length: 20 }, () => 100);
      const result = checkAllRules(data, controlLimits);

      expect(result.rules.length).toBe(6);
      expect(result.lastRun).toBe(20);
    });
  });

  describe('checkValue', () => {
    it('应该正确检测新值是否违反规则', () => {
      const history = Array.from({ length: 10 }, () => 100);
      const newValue = 116;

      const results = checkValue(newValue, history, controlLimits);

      // 应该检测到 1_3s 违规
      const oneThreeSResult = results.find(r => r.rule === WestgardRuleType.ONE_THREE_S);
      expect(oneThreeSResult?.passed).toBe(false);
    });
  });
});
