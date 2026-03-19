/**
 * Progress Tracker - 进度跟踪器
 *
 * 提供生成和处理过程的进度跟踪功能
 */

/**
 * 进度回调函数类型
 */
export interface ProgressCallback {
  /**
   * 进度更新回调
   * @param current 当前完成的数量
   * @param total 总数量
   * @param percent 百分比（0-100）
   * @param message 当前处理的消息
   */
  (current: number, total: number, percent: number, message: string): void;
}

/**
 * 进度配置接口
 */
export interface ProgressConfig {
  /** 总任务数量 */
  total: number;
  /** 初始完成数量（默认 0） */
  current?: number;
  /** 进度回调函数 */
  onProgress?: ProgressCallback;
}

/**
 * 进度跟踪器类
 */
export class ProgressTracker {
  private total: number;
  private current: number;
  private onProgress?: ProgressCallback;
  private lastPercent: number;
  private enabled: boolean;

  /**
   * 创建进度跟踪器
   * @param config 进度配置
   */
  constructor(config: ProgressConfig) {
    this.total = config.total;
    this.current = config.current || 0;
    this.onProgress = config.onProgress;
    this.lastPercent = 0;
    this.enabled = Boolean(config.onProgress);
  }

  /**
   * 启用进度跟踪
   */
  public enable(): void {
    this.enabled = true;
  }

  /**
   * 禁用进度跟踪
   */
  public disable(): void {
    this.enabled = false;
  }

  /**
   * 更新进度
   * @param increment 增量（默认 1）
   * @param message 进度消息
   * @returns 是否触发了回调
   */
  public increment(increment: number = 1, message: string = ''): boolean {
    this.current += increment;

    if (!this.enabled || this.total <= 0) {
      return false;
    }

    const percent = Math.min(100, Math.floor((this.current / this.total) * 100));

    // 只在百分比变化时触发回调（避免太频繁）
    if (percent > this.lastPercent) {
      this.lastPercent = percent;
      if (this.onProgress) {
        this.onProgress(this.current, this.total, percent, message);
      }
      return true;
    }

    return false;
  }

  /**
   * 设置当前进度
   * @param current 当前完成数量
   * @param message 进度消息
   */
  public setCurrent(current: number, message: string = ''): void {
    if (current < 0) {
      this.current = 0;
    } else if (current > this.total) {
      this.current = this.total;
    } else {
      this.current = current;
    }

    if (this.enabled && this.onProgress) {
      const percent = Math.min(100, Math.floor((this.current / this.total) * 100));
      this.onProgress(this.current, this.total, percent, message);
    }
  }

  /**
   * 获取当前进度
   */
  public getCurrent(): number {
    return this.current;
  }

  /**
   * 获取总任务数
   */
  public getTotal(): number {
    return this.total;
  }

  /**
   * 获取百分比
   */
  public getPercent(): number {
    if (this.total <= 0) {return 0;}
    return Math.min(100, Math.floor((this.current / this.total) * 100));
  }

  /**
   * 重置进度
   */
  public reset(): void {
    this.current = 0;
    this.lastPercent = 0;
  }

  /**
   * 完成所有任务
   * @param message 完成消息
   */
  public complete(message: string = '完成'): void {
    this.current = this.total;
    if (this.enabled && this.onProgress) {
      this.onProgress(this.total, this.total, 100, message);
    }
  }

  /**
   * 创建子进度跟踪器（用于嵌套进度）
   * @param subTotal 子任务总数
   * @returns 子进度跟踪器
   */
  public createSubTracker(subTotal: number): ProgressTracker {
    return new ProgressTracker({
      total: subTotal,
      current: 0,
      onProgress: this.onProgress,
    });
  }
}

/**
 * 创建进度跟踪器的便捷函数
 * @param config 进度配置
 * @returns ProgressTracker 实例
 */
export function createProgressTracker(config: ProgressConfig): ProgressTracker {
  return new ProgressTracker(config);
}

/**
 * 将进度跟踪器适配为 Node.js 风格的回调
 * @param tracker 进度跟踪器
 * @returns 适配后的回调函数
 */
export function createProgressAdapter(tracker: ProgressTracker): (index: number, total: number) => void {
  return (index: number, total: number) => {
    const percent = Math.min(100, Math.floor((index / total) * 100));
    tracker.setCurrent(index, `处理中: ${index}/${total}`);
  };
}
