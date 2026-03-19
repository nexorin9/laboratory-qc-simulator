/**
 * Config Manager - 配置管理器
 *
 * 负责加载、保存和管理应用程序配置
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'fs';
import { join, dirname, relative } from 'path';

import { AppConfig, PartialConfig, DEFAULT_CONFIG } from './ConfigTypes';

/**
 * Config Manager 类定义
 */
export class ConfigManager {
  private config: AppConfig;
  private configPath: string;
  private readonly configVersion = '1.0.0';

  /**
   * 创建配置管理器实例
   * @param customPath 自定义配置文件路径（可选）
   */
  constructor(customPath?: string) {
    // 确定配置文件路径
    // 优先使用自定义路径，否则使用默认路径
    if (customPath) {
      this.configPath = customPath;
    } else {
      // 使用 .qc-simulator/config.json 作为配置文件
      // 位于项目根目录的上一级
      this.configPath = this.getDefaultConfigPath();
    }

    // 加载配置
    this.config = this.load();
  }

  /**
   * 获取默认配置文件路径
   */
  private getDefaultConfigPath(): string {
    // 配置文件位于项目根目录下的 .qc-simulator/config.json
    // 由于此文件在 src/config/ 目录，需要返回上两级
    return join(__dirname, '..', '..', '.qc-simulator', 'config.json');
  }

  /**
   * 加载配置文件
   */
  private load(): AppConfig {
    try {
      if (existsSync(this.configPath)) {
        const data = readFileSync(this.configPath, 'utf-8');
        const loadedConfig: Partial<AppConfig> = JSON.parse(data);

        // 合并默认配置，确保所有字段都存在
        const mergedConfig = this.mergeWithDefaults(loadedConfig);

        // 更新版本信息
        mergedConfig.lastVersion = this.configVersion;
        mergedConfig.lastRun = Date.now();

        // 保存更新后的配置
        this.save(mergedConfig);

        return mergedConfig as AppConfig;
      } else {
        // 配置文件不存在，使用默认配置
        return { ...DEFAULT_CONFIG };
      }
    } catch (error) {
      // 加载配置失败时使用默认配置，生产环境不输出错误详情
      if (process.env.DEBUG === 'true') {
        console.error('加载配置失败，使用默认配置:', error);
      }
      return { ...DEFAULT_CONFIG };
    }
  }

  /**
   * 将加载的配置与默认配置合并
   * @param loadedConfig 加载的配置
   */
  private mergeWithDefaults(loadedConfig: PartialConfig): AppConfig {
    const merged: Partial<AppConfig> = {
      user: { ...DEFAULT_CONFIG.user, ...loadedConfig.user },
      device: { ...DEFAULT_CONFIG.device, ...loadedConfig.device },
      llm: { ...DEFAULT_CONFIG.llm, ...loadedConfig.llm },
      export: { ...DEFAULT_CONFIG.export, ...loadedConfig.export },
      theme: { ...DEFAULT_CONFIG.theme, ...loadedConfig.theme },
      lastVersion: loadedConfig.lastVersion || this.configVersion,
      lastRun: loadedConfig.lastRun || Date.now(),
      guideCompleted: loadedConfig.guideCompleted || false,
    };

    return merged as AppConfig;
  }

  /**
   * 保存配置
   * @param config 要保存的配置（可选，默认保存当前配置）
   */
  public save(config?: AppConfig): void {
    const configToSave = config || this.config;

    try {
      // 确保配置目录存在
      const configDir = dirname(this.configPath);
      if (!existsSync(configDir)) {
        mkdirSync(configDir, { recursive: true });
      }

      // 写入配置文件
      writeFileSync(this.configPath, JSON.stringify(configToSave, null, 2), 'utf-8');
    } catch (error) {
      const errorMsg = `(error)`;
      if (process.env.DEBUG === 'true') {
        console.error(`保存配置失败: ${errorMsg}`);
      }
      throw new Error(`无法保存配置: ${errorMsg}`);
    }
  }

  /**
   * 获取当前配置
   */
  public getConfig(): AppConfig {
    return this.config;
  }

  /**
   * 获取配置的特定部分
   * @param key 配置键名
   */
  public getConfigValue<T extends keyof AppConfig>(key: T): AppConfig[T] {
    return this.config[key] as AppConfig[T];
  }

  /**
   * 更新配置
   * @param updates 更新内容
   */
  public updateConfig(updates: PartialConfig): void {
    this.config = this.mergeWithDefaults({
      ...this.config,
      ...updates,
    }) as AppConfig;

    // 更新最后运行时间
    this.config.lastRun = Date.now();

    // 保存更新后的配置
    this.save();
  }

  /**
   * 更新配置的特定部分
   * @param section 配置section名
   * @param updates 更新内容
   */
  public updateSection(
    section: keyof AppConfig,
    updates: any
  ): void {
    // 使用类型断言避免类型冲突
    const currentSection = (this.config as any)[section] || {};
    const updatedSection: any = { ...currentSection };

    // 将更新应用到当前配置
    for (const key in updates) {
      if (Object.prototype.hasOwnProperty.call(updates, key)) {
        updatedSection[key] = (updates as any)[key];
      }
    }

    (this.config as any)[section] = updatedSection;

    this.config.lastRun = Date.now();
    this.save();
  }

  /**
   * 重置配置为默认值
   * @param section 重置特定section（可选）
   */
  public resetConfig(section?: keyof AppConfig): void {
    if (section) {
      // 重置特定section
      (this.config[section] as any) = DEFAULT_CONFIG[section];
      this.config.lastRun = Date.now();
    } else {
      // 重置全部配置
      this.config = { ...DEFAULT_CONFIG };
    }

    this.save();
  }

  /**
   * 检查配置是否完整
   */
  public isValid(): boolean {
    // 检查必需字段
    const requiredFields: (keyof AppConfig)[] = ['user', 'device', 'llm', 'export', 'theme'];

    for (const field of requiredFields) {
      if (!(this.config as any)[field]) {
        return false;
      }
    }

    return true;
  }

  /**
   * 删除配置文件
   * 用于重置配置
   */
  public deleteConfigFile(): void {
    if (existsSync(this.configPath)) {
      unlinkSync(this.configPath);
    }
  }
}

/**
 * 全局配置管理器实例
 * 用于在应用中共享配置
 */
export const globalConfig = new ConfigManager();
