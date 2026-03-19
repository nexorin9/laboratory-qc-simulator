/**
 * Basic QC Data Generator - 基础质控数据生成器
 *
 * 用于生成符合正态分布的实验室质控数据。
 * 支持设置靶值、标准差、变异系数等参数。
 */

/**
 * 数据分布类型
 */
export enum DistributionType {
  /** 正态分布（高斯分布） */
  NORMAL = 'normal',
  /** 均匀分布 */
  UNIFORM = 'uniform',
  /** 三角分布 */
  TRIANGULAR = 'triangular',
}

/**
 * 质控数据配置
 */
export interface QCDataConfig {
  /** 靶值（目标值） */
  targetValue: number;
  /** 标准差 */
  sd?: number;
  /** 变异系数（CV） - 可选，如果提供将覆盖 SD */
  cv?: number;
  /** 分布类型 */
  distribution?: DistributionType;
  /** 数据点数量 */
  runSize?: number;
  /** 随机种子（用于可重现性） */
  seed?: number;
}

/**
 * 生成的质控数据点
 */
export interface QCDataPoint {
  /** 运行序号 */
  runNumber: number;
  /** 控制值 */
  value: number;
  /** 生成时间戳（可选） */
  timestamp?: number;
  /** 运行内序号（同一批次内的序号） */
  positionInRun?: number;
}

/**
 * 质控数据集
 */
export interface QCDataSet {
  /** 数据配置 */
  config: QCDataConfig;
  /** 数据点数组 */
  data: QCDataPoint[];
  /** 统计信息 */
  statistics: {
    mean: number;
    sd: number;
    min: number;
    max: number;
    count: number;
  };
}

/**
 * 基础随机数生成器（使用 Mulberry32 算法）
 * 提供可重现的随机数序列
 */
class SimpleRandom {
  private seed: number;

  constructor(seed?: number) {
    // 使用 mulberry32 算法，种子可以是任意整数
    this.seed = (seed !== undefined ? seed : Date.now()) | 0;
  }

  /**
   * 生成 [0, 1) 的随机数
   */
  public next(): number {
    let t = (this.seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * 生成 [min, max) 的随机数
   */
  public nextRange(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /**
   * 设置种子
   */
  public setSeed(seed: number): void {
    this.seed = seed | 0;
  }
}

/**
 * 来斯诺分布（Box-Muller 变换）
 * 用于从均匀分布生成正态分布
 */
function boxMullerTransform(r1: number, r2: number): [number, number] {
  const z0 = Math.sqrt(-2.0 * Math.log(r1)) * Math.cos(2.0 * Math.PI * r2);
  const z1 = Math.sqrt(-2.0 * Math.log(r1)) * Math.sin(2.0 * Math.PI * r2);
  return [z0, z1];
}

/**
 * 生成标准正态分布的随机数
 */
function randomNormal(rng: SimpleRandom): number {
  // 使用 Box-Muller 变换
  let u1 = rng.next();
  const u2 = rng.next();

  // 避免 log(0)
  while (u1 === 0) {
    u1 = rng.next();
  }

  const [z] = boxMullerTransform(u1, u2);
  return z;
}

/**
 * 生成均匀分布的随机数
 */
function randomUniform(rng: SimpleRandom): number {
  return rng.next();
}

/**
 * 生成三角分布的随机数
 */
function randomTriangular(rng: SimpleRandom): number {
  // 三角分布：mode = 0（对称三角分布）
  const u = rng.next();
  if (u < 0.5) {
    return Math.sqrt(2 * u) - 1;
  } else {
    return 1 - Math.sqrt(2 * (1 - u));
  }
}

/**
 * 基础质控数据生成器类
 */
export class BasicDataGenerator {
  private rng: SimpleRandom;

  /**
   * 创建生成器实例
   * @param seed 随机种子（可选）
   */
  constructor(seed?: number) {
    this.rng = new SimpleRandom(seed);
  }

  /**
   * 设置随机种子
   * @param seed 种子值
   */
  public setSeed(seed: number): void {
    this.rng.setSeed(seed);
  }

  /**
   * 生成单个质控数据点
   * @param config 配置参数
   * @returns 单个数据点
   */
  public generateSingleDataPoint(config: QCDataConfig): number {
    const { targetValue, sd = 1, distribution = DistributionType.NORMAL } = config;

    let randomValue: number;

    switch (distribution) {
      case DistributionType.NORMAL:
        randomValue = randomNormal(this.rng);
        break;
      case DistributionType.UNIFORM:
        randomValue = randomUniform(this.rng) * 2 - 1; // [-1, 1]
        break;
      case DistributionType.TRIANGULAR:
        randomValue = randomTriangular(this.rng);
        break;
      default:
        randomValue = randomNormal(this.rng);
    }

    // value = target + Z * SD
    return targetValue + randomValue * sd;
  }

  /**
   * 生成完整的质控数据集
   * @param config 配置参数
   * @returns 质控数据集
   */
  public generateQCData(config: QCDataConfig): QCDataSet {
    const {
      targetValue,
      sd = 1,
      cv,
      distribution = DistributionType.NORMAL,
      runSize = 20,
    } = config;

    // 如果提供了 CV，则计算 SD：SD = targetValue * CV / 100
    const calculatedSD = cv !== undefined ? (targetValue * cv) / 100 : sd;

    const data: QCDataPoint[] = [];
    const values: number[] = [];

    for (let i = 0; i < runSize; i++) {
      const value = this.generateSingleDataPoint(config);
      values.push(value);

      data.push({
        runNumber: i + 1,
        value: value,
        timestamp: Date.now(),
        positionInRun: i + 1,
      });
    }

    // 计算统计信息
    const statistics = this.calculateStatistics(values);

    return {
      config: {
        ...config,
        sd: calculatedSD,
      },
      data,
      statistics,
    };
  }

  /**
   * 批量生成多个数据集（用于多批次质控）
   * @param config 基础配置
   * @param batchCount 批次数
   * @returns 数据集数组
   */
  public generateBatchData(
    config: QCDataConfig,
    batchCount: number
  ): QCDataSet[] {
    const datasets: QCDataSet[] = [];

    for (let i = 0; i < batchCount; i++) {
      // 每批使用不同的种子以产生不同数据
      // 使用更大的偏移量确保不同批次有显著不同的随机序列
      const batchSeed = (config.seed || Date.now() * 1000) + i * 1234567;
      const batchGenerator = new BasicDataGenerator(batchSeed);

      const batchConfig: QCDataConfig = {
        ...config,
        seed: batchSeed,
      };

      datasets.push(batchGenerator.generateQCData(batchConfig));
    }

    return datasets;
  }

  /**
   * 计算数值数组的统计信息
   * @param values 数值数组
   * @returns 统计信息对象
   */
  private calculateStatistics(values: number[]): {
    mean: number;
    sd: number;
    min: number;
    max: number;
    count: number;
  } {
    const count = values.length;
    if (count === 0) {
      return { mean: 0, sd: 0, min: 0, max: 0, count: 0 };
    }

    // 计算均值
    const sum = values.reduce((acc, val) => acc + val, 0);
    const mean = sum / count;

    // 计算标准差（样本标准差）
    const squaredDiffs = values.map(val => (val - mean) ** 2);
    const variance = squaredDiffs.reduce((acc, val) => acc + val, 0) / count;
    const sd = Math.sqrt(variance);

    // 计算最小值和最大值
    const min = Math.min(...values);
    const max = Math.max(...values);

    return { mean, sd, min, max, count };
  }

  /**
   * 生成带有偏移的数据（用于模拟失控情况）
   * @param config 基础配置
   * @param offset 偏移量（以 SD 为单位）
   * @param offsetStart 开始偏移的位置（0 表示从第一个点开始）
   * @returns 质控数据集
   */
  public generateQCDataWithOffset(
    config: QCDataConfig,
    offset: number,
    offsetStart: number = 0
  ): QCDataSet {
    const { targetValue, sd = 1, runSize = 20 } = config;
    const data: QCDataPoint[] = [];
    const values: number[] = [];

    for (let i = 0; i < runSize; i++) {
      let value: number;

      if (i >= offsetStart) {
        // 偏移后的数据
        value = targetValue + (randomNormal(this.rng) + offset) * sd;
      } else {
        // 正常数据
        value = targetValue + randomNormal(this.rng) * sd;
      }

      values.push(value);

      data.push({
        runNumber: i + 1,
        value: value,
        timestamp: Date.now(),
        positionInRun: i + 1,
      });
    }

    const statistics = this.calculateStatistics(values);

    return {
      config: { ...config, sd },
      data,
      statistics,
    };
  }
}

/**
 * 快速生成质控数据的便捷函数
 * @param config 配置参数
 * @param seed 随机种子（可选）
 * @returns 质控数据集
 */
export function generateQCData(
  config: QCDataConfig,
  seed?: number
): QCDataSet {
  const generator = new BasicDataGenerator(seed);
  return generator.generateQCData(config);
}

/**
 * 快速生成单个数据点的便捷函数
 * @param config 配置参数
 * @param seed 随机种子（可选）
 * @returns 数据点值
 */
export function generateSingleDataPoint(
  config: QCDataConfig,
  seed?: number
): number {
  const generator = new BasicDataGenerator(seed);
  return generator.generateSingleDataPoint(config);
}

/**
 * 分页生成质控数据
 * @param config 配置参数
 * @param totalSize 总数据量
 * @param page 页码（从 1 开始）
 * @param pageSize 每页大小
 * @param seed 随机种子（可选）
 * @returns 分页数据集
 */
export function generateQCDataPaginated(
  config: QCDataConfig,
  totalSize: number,
  page: number,
  pageSize: number,
  seed?: number
): QCDataSet {
  const generator = new BasicDataGenerator(seed);

  // 计算当前页的偏移
  const startIndex = (page - 1) * pageSize;
  const effectiveRunSize = Math.min(pageSize, totalSize - startIndex);

  // 调整 runSize 为当前页大小
  const configPage = {
    ...config,
    runSize: effectiveRunSize,
  };

  // 生成数据
  const result = generator.generateQCData(configPage);

  // 调整 runNumber 以反映全局序号
  const adjustedData = result.data.map((point) => ({
    ...point,
    runNumber: startIndex + point.runNumber,
  }));

  return {
    ...result,
    data: adjustedData,
  };
}

/**
 * 带进度跟踪的批量生成
 * @param config 配置参数
 * @param batchCount 批次数
 * @param onProgress 进度回调
 * @param seed 随机种子（可选）
 * @returns 数据集数组
 */
export function generateBatchDataWithProgress(
  config: QCDataConfig,
  batchCount: number,
  onProgress?: (current: number, total: number, percent: number) => void,
  seed?: number
): QCDataSet[] {
  const datasets: QCDataSet[] = [];

  for (let i = 0; i < batchCount; i++) {
    const batchSeed = (config.seed || Date.now() * 1000) + i * 1234567;
    const batchGenerator = new BasicDataGenerator(batchSeed);

    const batchConfig: QCDataConfig = {
      ...config,
      seed: batchSeed,
    };

    datasets.push(batchGenerator.generateQCData(batchConfig));

    // 触发进度回调
    if (onProgress) {
      const percent = Math.min(100, Math.floor(((i + 1) / batchCount) * 100));
      onProgress(i + 1, batchCount, percent);
    }
  }

  return datasets;
}
