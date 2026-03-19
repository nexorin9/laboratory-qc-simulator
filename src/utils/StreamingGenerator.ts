/**
 * Streaming Generator - 流式数据生成器
 *
 * 提供流式处理能力，优化大数据集的内存使用
 */

/**
 * 流式数据生成器接口
 */
export interface StreamGenerator<T> {
  /** 生成下一个数据项 */
  next(): T;
  /** 检查是否还有数据 */
  hasMore(): boolean;
  /** 重置生成器 */
  reset(): void;
  /** 获取已生成的数量 */
  getCount(): number;
}

/**
 * 流式质控数据生成器
 */
export class QCStreamingGenerator implements StreamGenerator<number> {
  private config: {
    targetValue: number;
    sd: number;
    distribution: 'normal' | 'uniform' | 'triangular';
    seed?: number;
  };
  private rng: () => number;
  private count: number;
  private generatedCount: number;

  /**
   * 创建流式生成器
   * @param config 生成配置
   */
  constructor(config: {
    targetValue: number;
    sd: number;
    distribution?: 'normal' | 'uniform' | 'triangular';
    seed?: number;
  }) {
    this.config = {
      targetValue: config.targetValue,
      sd: config.sd,
      distribution: config.distribution || 'normal',
      seed: config.seed,
    };
    this.rng = this.createRng(config.seed);
    this.count = 0;
    this.generatedCount = 0;
  }

  /**
   * 生成下一个数据点
   */
  public next(): number {
    const { targetValue, sd, distribution } = this.config;
    let randomValue: number;

    switch (distribution) {
      case 'normal':
        randomValue = this.randomNormal();
        break;
      case 'uniform':
        randomValue = this.randomUniform() * 2 - 1;
        break;
      case 'triangular':
        randomValue = this.randomTriangular();
        break;
      default:
        randomValue = this.randomNormal();
    }

    this.count++;
    this.generatedCount++;
    return targetValue + randomValue * sd;
  }

  /**
   * 检查是否还有数据（始终返回 true，因为流是无限的）
   */
  public hasMore(): boolean {
    return true;
  }

  /**
   * 重置生成器
   */
  public reset(): void {
    this.count = 0;
    this.generatedCount = 0;
    this.rng = this.createRng(this.config.seed);
  }

  /**
   * 获取已生成的数量
   */
  public getCount(): number {
    return this.generatedCount;
  }

  /**
   * 设置新的随机种子
   * @param seed 种子值
   */
  public setSeed(seed: number): void {
    this.config.seed = seed;
    this.reset();
  }

  /**
   * 创建随机数生成器
   * @param seed 种子值
   */
  private createRng(seed?: number): () => number {
    if (seed !== undefined) {
      let s = seed | 0;
      return () => {
        s = (s + 0x6d2b79f5) | 0;
        return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
      };
    }
    return Math.random;
  }

  /**
   * 生成标准正态分布的随机数（Box-Muller 变换）
   */
  private randomNormal(): number {
    let u1 = this.rng();
    const u2 = this.rng();

    while (u1 === 0) {
      u1 = this.rng();
    }

    const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return z;
  }

  /**
   * 生成均匀分布的随机数
   */
  private randomUniform(): number {
    return this.rng();
  }

  /**
   * 生成三角分布的随机数
   */
  private randomTriangular(): number {
    const u = this.rng();
    if (u < 0.5) {
      return Math.sqrt(2 * u) - 1;
    } else {
      return 1 - Math.sqrt(2 * (1 - u));
    }
  }
}

/**
 * 流式生成器结果迭代器
 */
export class StreamingIterator<T> implements AsyncIterable<T> {
  private generator: StreamGenerator<T>;
  private maxCount: number;

  /**
   * 创建流式迭代器
   * @param generator 数据生成器
   * @param maxCount 最大生成数量
   */
  constructor(generator: StreamGenerator<T>, maxCount: number) {
    this.generator = generator;
    this.maxCount = maxCount;
  }

  /**
   * 异步迭代器
   */
  public async *[Symbol.asyncIterator](): AsyncIterator<T> {
    let count = 0;
    while (count < this.maxCount && this.generator.hasMore()) {
      yield this.generator.next();
      count++;
    }
  }

  /**
   * 同步迭代器
   */
  public [Symbol.iterator](): Iterator<T> {
    let count = 0;
    return {
      next: () => {
        if (count < this.maxCount && this.generator.hasMore()) {
          const value = this.generator.next();
          count++;
          return { value, done: false };
        }
        return { value: undefined, done: true };
      },
    };
  }

  /**
   * 收集所有数据到数组
   */
  public async collect(): Promise<T[]> {
    const result: T[] = [];
    for await (const item of this) {
      result.push(item);
    }
    return result;
  }

  /**
   * 限制生成数量
   * @param n 最大数量
   */
  public limit(n: number): StreamingIterator<T> {
    return new StreamingIterator(this.generator, n);
  }

  /**
   * 跳过前 n 个数据
   * @param n 跳过的数量
   */
  public skip(n: number): StreamingIterator<T> {
    const skippedGenerator = new (class implements StreamGenerator<T> {
      private innerGen: StreamGenerator<T>;
      private skipped = 0;

      constructor(gen: StreamGenerator<T>) {
        this.innerGen = gen;
      }

      public next(): T {
        if (this.skipped < n) {
          this.innerGen.next();
          this.skipped++;
        }
        return this.innerGen.next();
      }

      public hasMore(): boolean {
        return this.innerGen.hasMore();
      }

      public reset(): void {
        this.innerGen.reset();
        this.skipped = 0;
      }

      public getCount(): number {
        return this.innerGen.getCount();
      }
    })(this.generator);

    return new StreamingIterator(skippedGenerator, this.maxCount - n);
  }

  /**
   * 映射转换
   * @param transform 转换函数
   */
  public map<U>(transform: (value: T) => U): StreamingIterator<U> {
    const mappedGenerator = new (class implements StreamGenerator<U> {
      private innerGen: StreamGenerator<T>;

      constructor(gen: StreamGenerator<T>) {
        this.innerGen = gen;
      }

      public next(): U {
        return transform(this.innerGen.next());
      }

      public hasMore(): boolean {
        return this.innerGen.hasMore();
      }

      public reset(): void {
        this.innerGen.reset();
      }

      public getCount(): number {
        return this.innerGen.getCount();
      }
    })(this.generator);

    return new StreamingIterator(mappedGenerator, this.maxCount);
  }
}

/**
 * 创建流式质控数据生成器
 * @param config 生成配置
 * @returns QCStreamingGenerator 实例
 */
export function createStreamingGenerator(config: {
  targetValue: number;
  sd: number;
  distribution?: 'normal' | 'uniform' | 'triangular';
  seed?: number;
}): QCStreamingGenerator {
  return new QCStreamingGenerator(config);
}

/**
 * 创建流式迭代器
 * @param generator 数据生成器
 * @param count 生成数量
 * @returns StreamingIterator 实例
 */
export function createStreamingIterator<T>(
  generator: StreamGenerator<T>,
  count: number
): StreamingIterator<T> {
  return new StreamingIterator(generator, count);
}
