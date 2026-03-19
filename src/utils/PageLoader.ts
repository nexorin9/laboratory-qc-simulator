/**
 * Page Loader - 数据分页加载工具
 *
 * 提供大数据集的分页加载功能，优化内存使用和加载速度
 */

/**
 * 分页配置接口
 */
export interface PaginationConfig {
  /** 页码，从 1 开始 */
  page: number;
  /** 每页大小 */
  pageSize: number;
}

/**
 * 分页结果接口
 */
export interface PaginationResult<T> {
  /** 当前页数据 */
  data: T[];
  /** 总数据量 */
  total: number;
  /** 总页数 */
  totalPages: number;
  /** 当前页码 */
  currentPage: number;
  /** 每页大小 */
  pageSize: number;
  /** 是否有下一页 */
  hasNextPage: boolean;
  /** 是否有上一页 */
  hasPrevPage: boolean;
}

/**
 * 分页加载器类
 */
export class PageLoader<T> {
  private data: T[];
  private pageSize: number;

  /**
   * 创建分页加载器
   * @param data 数据数组
   * @param pageSize 每页大小（默认 100）
   */
  constructor(data: T[], pageSize: number = 100) {
    this.data = data;
    this.pageSize = pageSize;
  }

  /**
   * 设置每页大小
   * @param pageSize 每页大小
   */
  public setPageSize(pageSize: number): void {
    if (pageSize > 0) {
      this.pageSize = pageSize;
    }
  }

  /**
   * 获取总页数
   */
  public getTotalPages(): number {
    return Math.ceil(this.data.length / this.pageSize);
  }

  /**
   * 获取总数据量
   */
  public getTotalCount(): number {
    return this.data.length;
  }

  /**
   * 加载指定页的数据
   * @param page 页码（从 1 开始）
   * @returns 分页结果
   */
  public loadPage(page: number): PaginationResult<T> {
    const totalPages = this.getTotalPages();
    const currentPage = Math.max(1, Math.min(page, totalPages));

    const startIndex = (currentPage - 1) * this.pageSize;
    const endIndex = Math.min(startIndex + this.pageSize, this.data.length);

    const paginatedData = this.data.slice(startIndex, endIndex);

    return {
      data: paginatedData,
      total: this.data.length,
      totalPages,
      currentPage,
      pageSize: this.pageSize,
      hasNextPage: currentPage < totalPages,
      hasPrevPage: currentPage > 1,
    };
  }

  /**
   * 获取所有数据（不推荐用于大数据集）
   */
  public getAll(): T[] {
    return this.data;
  }

  /**
   * 迭代器方法，支持 for...of 循环
   */
  public [Symbol.iterator](): Iterator<T> {
    let index = 0;
    return {
      next: () => {
        if (index < this.data.length) {
          return { value: this.data[index++], done: false };
        }
        return { value: undefined, done: true };
      },
    };
  }
}

/**
 * 创建分页加载器的便捷函数
 * @param data 数据数组
 * @param pageSize 每页大小（默认 100）
 * @returns PageLoader 实例
 */
export function createPageLoader<T>(data: T[], pageSize: number = 100): PageLoader<T> {
  return new PageLoader(data, pageSize);
}

/**
 * 生成大规模质控数据并分页返回（用于 API）
 * @param generateFunc 数据生成函数
 * @param totalCount 总数据量
 * @param page 页码
 * @param pageSize 每页大小
 * @returns 分页结果
 */
export async function generateAndPaginate(
  generateFunc: (start: number, count: number) => Promise<any[]>,
  totalCount: number,
  page: number,
  pageSize: number
): Promise<PaginationResult<any>> {
  const startIndex = (page - 1) * pageSize;
  const chunkSize = Math.min(pageSize, totalCount - startIndex);

  if (chunkSize <= 0) {
    return {
      data: [],
      total: totalCount,
      totalPages: Math.ceil(totalCount / pageSize),
      currentPage: page,
      pageSize,
      hasNextPage: false,
      hasPrevPage: page > 1,
    };
  }

  const data = await generateFunc(startIndex, chunkSize);

  return {
    data,
    total: totalCount,
    totalPages: Math.ceil(totalCount / pageSize),
    currentPage: page,
    pageSize,
    hasNextPage: page < Math.ceil(totalCount / pageSize),
    hasPrevPage: page > 1,
  };
}
