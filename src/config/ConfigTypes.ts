/**
 * Configuration Types - 配置类型定义
 *
 * 定义 laboratory-qc-simulator 的配置接口
 */

/**
 * 用户个人配置
 */
export interface UserProfile {
  /** 用户名 */
  username: string;
  /** 显示语言 */
  language: 'zh-CN' | 'en-US';
  /** 日期格式 */
  dateFormat: 'YYYY-MM-DD' | 'MM/DD/YYYY' | 'DD/MM/YYYY';
  /** 时区 */
  timezone: string;
}

/**
 * 设备设置
 */
export interface DeviceSettings {
  /** 默认分析仪型号 */
  defaultAnalyzer: string;
  /** 默认检测项目 */
  defaultTest: string;
  /** 默认靶值 */
  defaultTarget: number;
  /** 默认SD值 */
  defaultSD: number;
  /** 默认CV值 */
  defaultCV?: number;
  /** 默认质控水平 */
  qualityLevel: 'low' | 'medium' | 'high';
}

/**
 * LLM 设置
 */
export interface LLMSettings {
  /** API 类型 */
  apiKey: string;
  /** API 端点 */
  endpoint: string;
  /** 模型名称 */
  model: string;
  /** 自动填充模板 */
  autoFillTemplate: boolean;
  /** 模板缓存时长（分钟） */
  cacheDuration: number;
}

/**
 * 导出设置
 */
export interface ExportSettings {
  /** 默认文件格式 */
  defaultFormat: 'csv' | 'excel';
  /** 包含统计信息 */
  includeStatistics: boolean;
  /** 包含规则检测结果 */
  includeRules: boolean;
  /** Excel 单个工作表 */
  singleSheet: boolean;
  /** 日期格式 */
  datePattern: string;
}

/**
 * 主题设置
 */
export interface ThemeSettings {
  /** 主题模式 */
  mode: 'light' | 'dark' | 'system';
  /** 主色调 */
  primaryColor: string;
  /** 字体大小 */
  fontSize: 'small' | 'medium' | 'large';
  /** 显示网格线 */
  showGrid: boolean;
}

/**
 * 应用配置 - 完整配置结构
 */
export interface AppConfig {
  /** 用户配置 */
  user: UserProfile;
  /** 设备配置 */
  device: DeviceSettings;
  /** LLM 配置 */
  llm: LLMSettings;
  /** 导出配置 */
  export: ExportSettings;
  /** 主题配置 */
  theme: ThemeSettings;
  /** 上次运行版本 */
  lastVersion: string;
  /** 上次运行时间 */
  lastRun: number;
  /** 新手引导状态 */
  guideCompleted: boolean;
}

/**
 * 部分配置类型（用于更新）- 所有字段都可选
 */
export type PartialConfig = {
  user?: Partial<UserProfile>;
  device?: Partial<DeviceSettings>;
  llm?: Partial<LLMSettings>;
  export?: Partial<ExportSettings>;
  theme?: Partial<ThemeSettings>;
  lastVersion?: string;
  lastRun?: number;
  guideCompleted?: boolean;
};

/**
 * 默认配置
 */
export const DEFAULT_CONFIG: AppConfig = {
  user: {
    username: 'guest',
    language: 'zh-CN',
    dateFormat: 'YYYY-MM-DD',
    timezone: 'Asia/Shanghai',
  },
  device: {
    defaultAnalyzer: 'Beckman AU5800',
    defaultTest: 'ALT',
    defaultTarget: 450,
    defaultSD: 15,
    qualityLevel: 'medium',
  },
  llm: {
    apiKey: '',
    endpoint: 'https://api.claude.ai/v1',
    model: 'claude-3-5-sonnet',
    autoFillTemplate: true,
    cacheDuration: 60,
  },
  export: {
    defaultFormat: 'csv',
    includeStatistics: true,
    includeRules: true,
    singleSheet: true,
    datePattern: 'YYYY-MM-DD HH:mm:ss',
  },
  theme: {
    mode: 'system',
    primaryColor: '#3b82f6',
    fontSize: 'medium',
    showGrid: true,
  },
  lastVersion: '1.0.0',
  lastRun: Date.now(),
  guideCompleted: false,
};
