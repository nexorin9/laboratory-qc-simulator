/**
 * Config Validator - 配置验证器
 *
 * 提供配置验证功能，确保配置的正确性
 */

import { AppConfig, PartialConfig } from './ConfigTypes';

/**
 * 验证结果
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * 配置验证器类
 */
export class ConfigValidator {
  private errors: string[] = [];
  private warnings: string[] = [];

  /**
   * 验证整个配置
   * @param config 配置对象
   */
  public validate(config: PartialConfig): ValidationResult {
    this.errors = [];
    this.warnings = [];

    // 验证各个section
    if (config.user) {
      this.validateUser(config.user);
    }

    if (config.device) {
      this.validateDevice(config.device);
    }

    if (config.llm) {
      this.validateLLM(config.llm);
    }

    if (config.export) {
      this.validateExport(config.export);
    }

    if (config.theme) {
      this.validateTheme(config.theme);
    }

    return {
      valid: this.errors.length === 0,
      errors: this.errors,
      warnings: this.warnings,
    };
  }

  /**
   * 验证用户配置
   * @param user 用户配置
   */
  private validateUser(user: any): void {
    if (typeof user.username !== 'string' || user.username.length === 0) {
      this.errors.push('用户名必须是非空字符串');
    }

    if (user.language && !['zh-CN', 'en-US'].includes(user.language)) {
      this.errors.push('语言必须是 zh-CN 或 en-US');
    }

    if (user.dateFormat && !['YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY'].includes(user.dateFormat)) {
      this.warnings.push('未知的日期格式，使用默认格式');
    }

    if (user.timezone && !this.isValidTimeZone(user.timezone)) {
      this.warnings.push(`未知的时区: ${user.timezone}，使用默认时区`);
    }
  }

  /**
   * 验证设备配置
   * @param device 设备配置
   */
  private validateDevice(device: any): void {
    if (typeof device.defaultAnalyzer !== 'string' || device.defaultAnalyzer.length === 0) {
      this.errors.push('分析仪型号必须是非空字符串');
    }

    if (typeof device.defaultTest !== 'string' || device.defaultTest.length === 0) {
      this.errors.push('检测项目必须是非空字符串');
    }

    if (typeof device.defaultTarget !== 'number') {
      this.errors.push('靶值必须是数字');
    } else if (device.defaultTarget <= 0) {
      this.warnings.push('靶值应该为正数');
    }

    if (typeof device.defaultSD !== 'number') {
      this.errors.push('SD值必须是数字');
    } else if (device.defaultSD <= 0) {
      this.errors.push('SD值必须为正数');
    }

    if (device.qualityLevel && !['low', 'medium', 'high'].includes(device.qualityLevel)) {
      this.errors.push('质控水平必须是 low、medium 或 high');
    }
  }

  /**
   * 验证LLM配置
   * @param llm LLM配置
   */
  private validateLLM(llm: any): void {
    if (llm.apiKey && llm.apiKey.length < 10) {
      this.warnings.push('API密钥长度异常，可能导致API调用失败');
    }

    if (llm.endpoint && !this.isValidURL(llm.endpoint)) {
      this.warnings.push('API端点URL格式可能不正确');
    }

    if (llm.model && typeof llm.model !== 'string') {
      this.errors.push('模型名称必须是字符串');
    }

    if (llm.cacheDuration && (typeof llm.cacheDuration !== 'number' || llm.cacheDuration < 0)) {
      this.errors.push('缓存时长必须是非负数字');
    }
  }

  /**
   * 验证导出配置
   * @param exportConfig 导出配置
   */
  private validateExport(exportConfig: any): void {
    if (exportConfig.defaultFormat && !['csv', 'excel'].includes(exportConfig.defaultFormat)) {
      this.errors.push('默认文件格式必须是 csv 或 excel');
    }

    if (exportConfig.datePattern && !this.isValidDatePattern(exportConfig.datePattern)) {
      this.warnings.push('日期格式序列可能不正确');
    }
  }

  /**
   * 验证主题配置
   * @param theme 主题配置
   */
  private validateTheme(theme: any): void {
    if (theme.mode && !['light', 'dark', 'system'].includes(theme.mode)) {
      this.errors.push('主题模式必须是 light、dark 或 system');
    }

    if (theme.fontSize && !['small', 'medium', 'large'].includes(theme.fontSize)) {
      this.errors.push('字体大小必须是 small、medium 或 large');
    }

    if (theme.primaryColor && !this.isValidColor(theme.primaryColor)) {
      this.warnings.push('主色调格式可能不正确，使用默认颜色');
    }
  }

  /**
   * 验证时区
   * @param timezone 时区字符串
   */
  private isValidTimeZone(timezone: string): boolean {
    // 简单验证，检查是否包含 '/'
    // 更严格的验证需要维护时区列表
    return timezone.includes('/');
  }

  /**
   * 验证URL格式
   * @param url URL字符串
   */
  private isValidURL(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 验证日期格式
   * @param pattern 日期格式字符串
   */
  private isValidDatePattern(pattern: string): boolean {
    // 简单验证，检查是否包含有效的日期格式符
    const validPatterns = ['YYYY', 'MM', 'DD', 'HH', 'mm', 'ss'];
    for (const p of validPatterns) {
      if (pattern.includes(p)) {
        return true;
      }
    }
    return false;
  }

  /**
   * 验证颜色格式
   * @param color 颜色字符串
   */
  private isValidColor(color: string): boolean {
    // 支持的格式：
    // 1. HEX: #FFFFFF, #FFF
    // 2. RGB/RGBA: rgb(255, 255, 255), rgba(255, 255, 255, 0.5)
    // 3. HSL/HSLA: hsl(0, 0%, 100%), hsla(0, 0%, 100%, 0.5)
    // 4. CSS named colors: red, blue, etc.

    // HEX 颜色
    if (/^#([0-9A-F]{3}){1,2}$/i.test(color)) {
      return true;
    }

    // RGB/RGBA 颜色
    if (/^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(\s*,\s*[0-9.]+)?\s*\)$/i.test(color)) {
      return true;
    }

    // HSL/HSLA 颜色
    if (/^hsla?\(\s*\d+\s*,\s*\d+%\s*,\s*\d+%\s*(,\s*[0-9.]+)?\s*\)$/i.test(color)) {
      return true;
    }

    // CSS named colors (简单检查)
    const namedColors = [
      'transparent', 'black', 'white', 'gray', 'grey', 'red', 'green', 'blue',
      'yellow', 'orange', 'purple', 'pink', 'brown', 'cyan', 'magenta'
    ];
    if (namedColors.includes(color.toLowerCase())) {
      return true;
    }

    return false;
  }
}

/**
 * 全局验证器实例
 */
export const configValidator = new ConfigValidator();
