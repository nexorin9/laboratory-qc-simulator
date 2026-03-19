/**
 * Environment Variable Validator - 环境变量验证器
 *
 * 提供运行时环境变量验证功能，确保应用启动时配置正确
 */

/**
 * 环境变量验证错误
 */
export interface EnvValidationError {
  variable: string;
  message: string;
  severity: 'error' | 'warning';
  recommendedValue?: string;
}

/**
 * 环境变量验证结果
 */
export interface EnvValidationResult {
  valid: boolean;
  errors: EnvValidationError[];
  warnings: EnvValidationError[];
}

/**
 * 必需的环境变量列表
 */
export const REQUIRED_ENV_VARS = ['PORT'] as const;

/**
 * 可选但推荐的环境变量列表
 */
export const RECOMMENDED_ENV_VARS = ['LLM_API_KEY', 'OPENAI_API_KEY', 'LLM_BASE_URL'] as const;

/**
 * 环境变量验证器类
 */
export class EnvValidator {
  private errors: EnvValidationError[] = [];
  private warnings: EnvValidationError[] = [];

  /**
   * 验证.all 环境变量
   */
  public validateAll(): EnvValidationResult {
    this.errors = [];
    this.warnings = [];

    this.validateRequiredVars();
    this.validatePort();
    this.validateLLMConfig();
    this.validateOptionalVars();

    return {
      valid: this.errors.length === 0,
      errors: this.errors,
      warnings: this.warnings,
    };
  }

  /**
   * 验证必需的环境变量
   */
  private validateRequiredVars(): void {
    for (const varName of REQUIRED_ENV_VARS) {
      const value = process.env[varName];
      if (value === undefined || value === '') {
        this.errors.push({
          variable: varName,
          message: `必需的环境变量 ${varName} 未设置`,
          severity: 'error',
          recommendedValue: '3000',
        });
      }
    }
  }

  /**
   * 验证 PORT 变量（特殊验证，必须是有效端口号）
   * 注意：此方法假设 validateRequiredVars 已经检查过 PORT 是否存在
   */
  private validatePort(): void {
    const portStr = process.env.PORT;
    if (portStr === undefined || portStr === '') {
      // 已由 validateRequiredVars 处理
      return;
    }

    const port = parseInt(portStr, 10);
    if (isNaN(port)) {
      this.errors.push({
        variable: 'PORT',
        message: `PORT 必须是数字，当前值: "${portStr}"`,
        severity: 'error',
        recommendedValue: '3000',
      });
    } else if (port < 1 || port > 65535) {
      this.errors.push({
        variable: 'PORT',
        message: `PORT 必须在 1-65535 范围内，当前值: ${port}`,
        severity: 'error',
        recommendedValue: '3000',
      });
    } else if (port < 1024) {
      this.warnings.push({
        variable: 'PORT',
        message: `PORT使用的是系统端口 (${port})，可能需要管理员权限`,
        severity: 'warning',
        recommendedValue: '3000',
      });
    }
  }

  /**
   * 验证 LLM 相关配置
   */
  private validateLLMConfig(): void {
    const llmApiKey = process.env.LLM_API_KEY;
    const openaiApiKey = process.env.OPENAI_API_KEY;

    // 如果配置了任一 API key，进行格式验证
    if (llmApiKey && llmApiKey.length < 10) {
      this.warnings.push({
        variable: 'LLM_API_KEY',
        message: 'LLM_API_KEY 长度过短，可能导致 API 调用失败',
        severity: 'warning',
      });
    }

    if (openaiApiKey && openaiApiKey.length < 10) {
      this.warnings.push({
        variable: 'OPENAI_API_KEY',
        message: 'OPENAI_API_KEY 长度过短，可能导致 API 调用失败',
        severity: 'warning',
      });
    }

    // 验证 LLM_BASE_URL 格式
    const llmBaseUrl = process.env.LLM_BASE_URL;
    if (llmBaseUrl && !this.isValidUrl(llmBaseUrl)) {
      this.warnings.push({
        variable: 'LLM_BASE_URL',
        message: `LLM_BASE_URL 格式可能不正确: "${llmBaseUrl}"`,
        severity: 'warning',
        recommendedValue: 'https://api.anthropic.com/v1',
      });
    }
  }

  /**
   * 验证可选但推荐的环境变量
   */
  private validateOptionalVars(): void {
    // 检查是否设置了 API key 但没有设置对应的 model
    if (process.env.LLM_API_KEY && !process.env.LLM_MODEL) {
      this.warnings.push({
        variable: 'LLM_MODEL',
        message: 'LLM_API_KEY 已设置，但 LLM_MODEL 未设置，将使用默认值',
        severity: 'warning',
        recommendedValue: 'claude-3-5-sonnet',
      });
    }
  }

  /**
   * 检查 URL 格式
   */
  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 获取错误消息列表
   */
  public getErrorMessages(): string[] {
    return this.errors.map((e) => `[ERROR] ${e.variable}: ${e.message}`);
  }

  /**
   * 获取警告消息列表
   */
  public getWarningMessages(): string[] {
    return this.warnings.map((w) => `[WARNING] ${w.variable}: ${w.message}`);
  }

  /**
   * 格式化验证结果为字符串
   */
  public formatResult(): string {
    const result = this.validateAll();
    let output = '';

    if (result.errors.length > 0) {
      output += '错误:\n';
      result.errors.forEach((e) => {
        output += `  - ${e.variable}: ${e.message}\n`;
        if (e.recommendedValue) {
          output += `    建议值: ${e.recommendedValue}\n`;
        }
      });
    }

    if (result.warnings.length > 0) {
      output += '警告:\n';
      result.warnings.forEach((w) => {
        output += `  - ${w.variable}: ${w.message}\n`;
        if (w.recommendedValue) {
          output += `    建议值: ${w.recommendedValue}\n`;
        }
      });
    }

    if (result.errors.length === 0 && result.warnings.length === 0) {
      output = '环境变量验证通过';
    }

    return output;
  }
}

/**
 * 全局环境变量验证器实例
 */
export const envValidator = new EnvValidator();

/**
 * 便利函数：检查环境变量并输出结果
 */
export function checkEnvironment(): boolean {
  const result = envValidator.validateAll();

  if (result.errors.length > 0) {
    console.error('\n环境变量配置错误:');
    console.error(envValidator.formatResult());
    return false;
  }

  if (result.warnings.length > 0) {
    console.warn('\n环境变量警告:');
    console.warn(envValidator.formatResult());
  }

  return true;
}

/**
 * 便利函数：获取所有环境变量配置
 */
export function getAllEnvConfig(): Record<string, string | undefined> {
  const allKeys = new Set([
    ...REQUIRED_ENV_VARS,
    ...RECOMMENDED_ENV_VARS,
  ]);
  const config: Record<string, string | undefined> = {};
  for (const key of allKeys) {
    config[key] = process.env[key];
  }
  return config;
}

/**
 * 便利函数：安全获取环境变量
 * @param key 环境变量名
 * @param defaultValue 默认值
 * @param required 是否必需
 */
export function getEnvVar(
  key: string,
  defaultValue?: string,
  required: boolean = false
): string | undefined {
  const value = process.env[key];

  if (value === undefined || value === '') {
    if (required && defaultValue === undefined) {
      throw new Error(`Required environment variable ${key} is not set`);
    }
    return defaultValue;
  }

  return value;
}
