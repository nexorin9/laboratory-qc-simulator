/**
 * Variation Engine - 变异模拟引擎
 *
 * 用于模拟实验室质控数据中的各种变异模式：
 * - 随机变异（Random Variation）
 * - 趋势变异（Trend Variation）
 * - 周期变异（Cycle Variation）
 * - 偏移变异（Shift Variation）
 * - 漂移变异（Drift Variation）
 */

/**
 * 变异类型枚举
 */
export enum VariationType {
  /** 随机变异 - 添加随机波动 */
  RANDOM = 'random',
  /** 趶势变异 - 添加趋势性偏移 */
  TREND = 'trend',
  /** 周期变异 - 添加周期性波动 */
  CYCLE = 'cycle',
  /** 偏移变异 - 添加阶跃式偏移 */
  SHIFT = 'shift',
  /** 漂移变异 - 添加缓慢漂移 */
  DRIFT = 'drift',
}

/**
 * 变异配置接口
 */
export interface VariationConfig {
  /** 变异类型 */
  type: VariationType;
  /** 变异幅度（以 SD 为单位） */
  amplitude: number;
  /** 变异起点（数据索引） */
  startPoint?: number;
  /** 周期长度（仅用于周期变异） */
  period?: number;
  /** 斜率（仅用于趋势变异） */
  slope?: number;
  /** 漂移速率（仅用于漂移变异） */
  driftRate?: number;
}

/**
 * 变异引擎类
 */
export class VariationEngine {
  private rng: () => number;

  /**
   * 创建变异引擎
   * @param rng 随机数生成函数（可选，默认使用 Math.random）
   */
  constructor(rng?: () => number) {
    this.rng = rng || Math.random;
  }

  /**
   * 设置自定义随机数生成器
   * @param rng 随机数生成函数
   */
  public setRandomGenerator(rng: () => number): void {
    this.rng = rng;
  }

  /**
   * 添加随机变异
   * @param data 原始数据
   * @param sdMultiplier SD 乘数（控制变异幅度）
   * @returns 添加随机变异后的数据
   */
  public addRandomVariation(data: number[], sdMultiplier: number = 1): number[] {
    return data.map(value => {
      // 生成标准正态分布的随机数
      const randomNormal = this.generateNormalRandom();
      return value + randomNormal * sdMultiplier;
    });
  }

  /**
   * 添加趋势变异
   * @param data 原始数据
   * @param slope 趋势斜率（每点增加的量）
   * @param startPoint 变异起点索引（默认从第一个点开始）
   * @returns 添加趋势变异后的数据
   */
  public addTrendVariation(
    data: number[],
    slope: number = 0.1,
    startPoint: number = 0
  ): number[] {
    return data.map((value, index) => {
      if (index >= startPoint) {
        // 从 startPoint 开始添加趋势
        const trendOffset = (index - startPoint) * slope;
        return value + trendOffset;
      }
      return value;
    });
  }

  /**
   * 添加周期变异
   * @param data 原始数据
   * @param amplitude 周期幅度（以 SD 为单位）
   * @param period 周期长度（数据点数）
   * @param startPoint 变异起点索引
   * @returns 添加周期变异后的数据
   */
  public addCycleVariation(
    data: number[],
    amplitude: number = 1,
    period: number = 20,
    startPoint: number = 0
  ): number[] {
    const PI = Math.PI;
    return data.map((value, index) => {
      if (index >= startPoint) {
        // 使用正弦函数生成周期性波动
        const phase = (index - startPoint) * (2 * PI) / period;
        const cycleValue = amplitude * Math.sin(phase);
        return value + cycleValue;
      }
      return value;
    });
  }

  /**
   * 添加偏移变异（阶跃式偏移）
   * @param data 原始数据
   * @param shiftAmount 偏移量（以 SD 为单位）
   * @param startPoint 偏移开始点索引
   * @returns 添加偏移变异后的数据
   */
  public addShiftVariation(
    data: number[],
    shiftAmount: number = 2,
    startPoint: number = 0
  ): number[] {
    return data.map((value, index) => {
      if (index >= startPoint) {
        return value + shiftAmount;
      }
      return value;
    });
  }

  /**
   * 添加漂移变异（缓慢漂移）
   * @param data 原始数据
   * @param driftRate 漂移速率（每点的漂移量，以 SD 为单位）
   * @param startPoint 漂移起点索引
   * @returns 添加漂移变异后的数据
   */
  public addDriftVariation(
    data: number[],
    driftRate: number = 0.05,
    startPoint: number = 0
  ): number[] {
    let accumulatedDrift = 0;
    return data.map((value, index) => {
      if (index >= startPoint) {
        accumulatedDrift += driftRate;
        return value + accumulatedDrift;
      }
      return value;
    });
  }

  /**
   * 批量应用多种变异
   * @param data 原始数据
   * @param variations 变异配置数组
   * @returns 应用所有变异后的数据
   */
  public applyVariations(data: number[], variations: VariationConfig[]): number[] {
    let result = [...data];

    for (const variation of variations) {
      switch (variation.type) {
        case VariationType.RANDOM:
          result = this.addRandomVariation(result, variation.amplitude);
          break;
        case VariationType.TREND:
          result = this.addTrendVariation(result, variation.slope || 0.1, variation.startPoint || 0);
          break;
        case VariationType.CYCLE:
          result = this.addCycleVariation(result, variation.amplitude, variation.period || 20, variation.startPoint || 0);
          break;
        case VariationType.SHIFT:
          result = this.addShiftVariation(result, variation.amplitude, variation.startPoint || 0);
          break;
        case VariationType.DRIFT:
          result = this.addDriftVariation(result, variation.driftRate || 0.05, variation.startPoint || 0);
          break;
      }
    }

    return result;
  }

  /**
   * 生成标准正态分布的随机数（Box-Muller 变换）
   * @returns 标准正态分布的随机数
   */
  private generateNormalRandom(): number {
    // Box-Muller 变换
    let u1 = this.rng();
    const u2 = this.rng();

    // 避免 log(0)
    while (u1 === 0) {
      u1 = this.rng();
    }

    const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return z;
  }
}

/**
 * 创建变异引擎的便捷函数
 * @param rng 随机数生成函数（可选）
 * @returns VariationEngine 实例
 */
export function createVariationEngine(rng?: () => number): VariationEngine {
  return new VariationEngine(rng);
}

/**
 * 生成包含多种变异的质控数据
 * @param baseData 基础数据
 * @param variations 变异配置
 * @returns 变异后的数据
 */
export function generateVariatedData(
  baseData: number[],
  variations: VariationConfig[]
): number[] {
  const engine = new VariationEngine();
  return engine.applyVariations(baseData, variations);
}
