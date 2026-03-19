/**
 * Config Manager Tests - 配置管理器单元测试
 *
 * 测试配置管理器的核心功能
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { ConfigManager } from '../src/config/ConfigManager';
import { ConfigValidator } from '../src/config/ConfigValidator';
import { DEFAULT_CONFIG } from '../src/config/ConfigTypes';
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync, renameSync } from 'fs';
import { join } from 'path';

// 使用临时目录进行测试
const testConfigPath = join(__dirname, '..', 'test-config.json');

describe('ConfigManager', () => {
  let manager: ConfigManager;

  beforeEach(() => {
    // 创建测试配置管理器，使用测试文件路径
    manager = new ConfigManager(testConfigPath);
  });

  afterEach(() => {
    // 清理测试文件
    if (existsSync(testConfigPath)) {
      unlinkSync(testConfigPath);
    }
  });

  describe('Initialization', () => {
    it('应该创建配置管理器实例', () => {
      expect(manager).toBeDefined();
    });

    it('应该加载默认配置', () => {
      const config = manager.getConfig();
      expect(config).toBeDefined();
      expect(config.user).toBeDefined();
      expect(config.device).toBeDefined();
      expect(config.llm).toBeDefined();
      expect(config.export).toBeDefined();
      expect(config.theme).toBeDefined();
    });
  });

  describe('Configuration Access', () => {
    it('应该获取完整配置对象', () => {
      const config = manager.getConfig();
      expect(config.user.username).toBe('guest');
      expect(config.device.defaultAnalyzer).toBe('Beckman AU5800');
      expect(config.device.defaultTest).toBe('ALT');
      // 使用 ConfigTypes 中的默认值
      expect(config.device.defaultTarget).toBe(450);
      expect(config.device.defaultSD).toBe(15);
    });

    it('应该获取配置的特定值', () => {
      // 使用 as any 绕过类型检查，因为 getConfigValue 只接受 keyof AppConfig
      const username = (manager.getConfigValue as any)('user');
      expect(username?.username).toBe('guest');
    });
  });

  describe('Configuration Update', () => {
    it('应该更新整个配置', () => {
      const updates = {
        user: { username: 'test-user' },
        device: { defaultAnalyzer: 'Roche Cobas c501' },
      };

      manager.updateConfig(updates);
      const config = manager.getConfig();

      expect(config.user.username).toBe('test-user');
      expect(config.device.defaultAnalyzer).toBe('Roche Cobas c501');
      // 其他字段应该保持默认值
      expect(config.device.defaultTest).toBe('ALT');
    });

    it('应该更新配置的特定部分', () => {
      manager.updateSection('user', { username: 'john-doe' });

      const config = manager.getConfig();
      expect(config.user.username).toBe('john-doe');
    });

    it('应该自动保存配置', () => {
      manager.updateSection('user', { username: 'saved-user' });

      // 重新创建管理器实例以测试持久化
      const newManager = new ConfigManager(testConfigPath);
      expect(newManager.getConfig().user.username).toBe('saved-user');
    });
  });

  describe('Configuration Reset', () => {
    it('应该重置配置为默认值', () => {
      // 先修改配置
      manager.updateSection('user', { username: 'modified-user' });

      // 重置
      manager.resetConfig();

      const config = manager.getConfig();
      expect(config.user.username).toBe('guest');
    });

    it('应该重置特定部分', () => {
      // 修改多个部分
      manager.updateSection('user', { username: 'user-modified' });
      manager.updateSection('device', { defaultAnalyzer: 'Device-Modified' });

      // 只重置 user 部分
      manager.resetConfig('user');

      const config = manager.getConfig();
      expect(config.user.username).toBe('guest');
      expect(config.device.defaultAnalyzer).toBe('Device-Modified');
    });
  });

  describe('Validation', () => {
    it('应该验证有效配置', () => {
      const validator = new ConfigValidator();
      const result = validator.validate({});

      expect(result.valid).toBe(true);
      expect(result.errors.length).toBe(0);
    });

    it('应该检测无效的用户名', () => {
      const validator = new ConfigValidator();
      const result = validator.validate({ user: { username: '' } });

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('用户名必须是非空字符串');
    });

    it('应该检测无效的语言设置', () => {
      const validator = new ConfigValidator();
      // 使用 as any 绕过类型检查
      const result = validator.validate({ user: { language: 'invalid' as any } });

      expect(result.valid).toBe(false);
    });

    it('应该检测无效的 SD 值', () => {
      const validator = new ConfigValidator();
      const result = validator.validate({ device: { defaultSD: -5 } });

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('SD值必须为正数');
    });
  });
});

describe('ConfigValidator', () => {
  let validator: ConfigValidator;

  beforeEach(() => {
    validator = new ConfigValidator();
  });

  describe('User Configuration Validation', () => {
    it('应该接受有效的用户配置', () => {
      const result = validator.validate({
        user: {
          username: 'test-user',
          language: 'zh-CN',
          dateFormat: 'YYYY-MM-DD',
        },
      });

      expect(result.valid).toBe(true);
    });

    it('应该拒绝空用户名', () => {
      const result = validator.validate({ user: { username: '' } });
      expect(result.valid).toBe(false);
    });

    it('应该拒绝无效的语言', () => {
      const result = validator.validate({ user: { language: 'invalid' as any } });
      expect(result.valid).toBe(false);
    });
  });

  describe('Device Configuration Validation', () => {
    it('应该接受有效的设备配置', () => {
      const result = validator.validate({
        device: {
          defaultAnalyzer: 'Beckman AU5800',
          defaultTest: 'ALT',
          defaultTarget: 100,
          defaultSD: 5,
        },
      });

      expect(result.valid).toBe(true);
    });

    it('应该拒绝负的 SD 值', () => {
      const result = validator.validate({ device: { defaultSD: -1 } });
      expect(result.valid).toBe(false);
    });

    it('应该警告负的靶值', () => {
      const result = validator.validate({ device: { defaultTarget: -100 } });
      expect(result.warnings.length).toBeGreaterThan(0);
    });
  });

  describe('Theme Configuration Validation', () => {
    it('应该接受有效的主题配置', () => {
      const result = validator.validate({
        theme: {
          mode: 'light',
          fontSize: 'medium',
          primaryColor: '#3b82f6',
        },
      });

      expect(result.valid).toBe(true);
    });

    it('应该接受有效的 HEX 颜色', () => {
      const result = validator.validate({ theme: { primaryColor: '#ff0000' } });
      expect(result.valid).toBe(true);
    });

    it('应该接受有效的 RGB 颜色', () => {
      const result = validator.validate({ theme: { primaryColor: 'rgb(255, 0, 0)' } });
      expect(result.valid).toBe(true);
    });
  });
});

describe('Configuration Persistence', () => {
  it('应该在文件系统中保存配置', () => {
    const manager = new ConfigManager(testConfigPath);

    // 修改配置
    manager.updateSection('user', { username: 'persistent-user' });

    // 检查文件是否存在
    expect(existsSync(testConfigPath)).toBe(true);

    // 读取文件内容并验证
    const content = readFileSync(testConfigPath, 'utf-8');
    expect(content).toContain('persistent-user');
  });

  it('应该从文件系统加载配置', () => {
    // 先创建一个配置文件
    const initialConfig = {
      user: { username: 'file-user' },
      device: DEFAULT_CONFIG.device,
      llm: DEFAULT_CONFIG.llm,
      export: DEFAULT_CONFIG.export,
      theme: DEFAULT_CONFIG.theme,
      lastVersion: '1.0.0',
      lastRun: Date.now(),
      guideCompleted: false,
    };

    // 确保目录存在
    const dir = join(__dirname, '..');
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }

    writeFileSync(testConfigPath, JSON.stringify(initialConfig, null, 2));

    // 创建新管理器实例以加载配置
    const manager = new ConfigManager(testConfigPath);
    expect(manager.getConfig().user.username).toBe('file-user');
  });
});
