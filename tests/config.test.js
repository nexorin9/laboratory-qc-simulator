"use strict";
/**
 * Config Manager Tests - 配置管理器单元测试
 *
 * 测试配置管理器的核心功能
 */
Object.defineProperty(exports, "__esModule", { value: true });
const globals_1 = require("@jest/globals");
const ConfigManager_1 = require("../src/config/ConfigManager");
const ConfigValidator_1 = require("../src/config/ConfigValidator");
const ConfigTypes_1 = require("../src/config/ConfigTypes");
const fs_1 = require("fs");
const path_1 = require("path");
// 使用临时目录进行测试
const testConfigPath = (0, path_1.join)(__dirname, '..', 'test-config.json');
(0, globals_1.describe)('ConfigManager', () => {
    let manager;
    (0, globals_1.beforeEach)(() => {
        // 创建测试配置管理器，使用测试文件路径
        manager = new ConfigManager_1.ConfigManager(testConfigPath);
    });
    (0, globals_1.afterEach)(() => {
        // 清理测试文件
        if ((0, fs_1.existsSync)(testConfigPath)) {
            (0, fs_1.unlinkSync)(testConfigPath);
        }
    });
    (0, globals_1.describe)('Initialization', () => {
        (0, globals_1.it)('应该创建配置管理器实例', () => {
            (0, globals_1.expect)(manager).toBeDefined();
        });
        (0, globals_1.it)('应该加载默认配置', () => {
            const config = manager.getConfig();
            (0, globals_1.expect)(config).toBeDefined();
            (0, globals_1.expect)(config.user).toBeDefined();
            (0, globals_1.expect)(config.device).toBeDefined();
            (0, globals_1.expect)(config.llm).toBeDefined();
            (0, globals_1.expect)(config.export).toBeDefined();
            (0, globals_1.expect)(config.theme).toBeDefined();
        });
    });
    (0, globals_1.describe)('Configuration Access', () => {
        (0, globals_1.it)('应该获取完整配置对象', () => {
            const config = manager.getConfig();
            (0, globals_1.expect)(config.user.username).toBe('guest');
            (0, globals_1.expect)(config.device.defaultAnalyzer).toBe('Beckman AU5800');
            (0, globals_1.expect)(config.device.defaultTest).toBe('ALT');
            // 使用 ConfigTypes 中的默认值
            (0, globals_1.expect)(config.device.defaultTarget).toBe(450);
            (0, globals_1.expect)(config.device.defaultSD).toBe(15);
        });
        (0, globals_1.it)('应该获取配置的特定值', () => {
            // 使用 as any 绕过类型检查，因为 getConfigValue 只接受 keyof AppConfig
            const username = manager.getConfigValue('user');
            (0, globals_1.expect)(username?.username).toBe('guest');
        });
    });
    (0, globals_1.describe)('Configuration Update', () => {
        (0, globals_1.it)('应该更新整个配置', () => {
            const updates = {
                user: { username: 'test-user' },
                device: { defaultAnalyzer: 'Roche Cobas c501' },
            };
            manager.updateConfig(updates);
            const config = manager.getConfig();
            (0, globals_1.expect)(config.user.username).toBe('test-user');
            (0, globals_1.expect)(config.device.defaultAnalyzer).toBe('Roche Cobas c501');
            // 其他字段应该保持默认值
            (0, globals_1.expect)(config.device.defaultTest).toBe('ALT');
        });
        (0, globals_1.it)('应该更新配置的特定部分', () => {
            manager.updateSection('user', { username: 'john-doe' });
            const config = manager.getConfig();
            (0, globals_1.expect)(config.user.username).toBe('john-doe');
        });
        (0, globals_1.it)('应该自动保存配置', () => {
            manager.updateSection('user', { username: 'saved-user' });
            // 重新创建管理器实例以测试持久化
            const newManager = new ConfigManager_1.ConfigManager(testConfigPath);
            (0, globals_1.expect)(newManager.getConfig().user.username).toBe('saved-user');
        });
    });
    (0, globals_1.describe)('Configuration Reset', () => {
        (0, globals_1.it)('应该重置配置为默认值', () => {
            // 先修改配置
            manager.updateSection('user', { username: 'modified-user' });
            // 重置
            manager.resetConfig();
            const config = manager.getConfig();
            (0, globals_1.expect)(config.user.username).toBe('guest');
        });
        (0, globals_1.it)('应该重置特定部分', () => {
            // 修改多个部分
            manager.updateSection('user', { username: 'user-modified' });
            manager.updateSection('device', { defaultAnalyzer: 'Device-Modified' });
            // 只重置 user 部分
            manager.resetConfig('user');
            const config = manager.getConfig();
            (0, globals_1.expect)(config.user.username).toBe('guest');
            (0, globals_1.expect)(config.device.defaultAnalyzer).toBe('Device-Modified');
        });
    });
    (0, globals_1.describe)('Validation', () => {
        (0, globals_1.it)('应该验证有效配置', () => {
            const validator = new ConfigValidator_1.ConfigValidator();
            const result = validator.validate({});
            (0, globals_1.expect)(result.valid).toBe(true);
            (0, globals_1.expect)(result.errors.length).toBe(0);
        });
        (0, globals_1.it)('应该检测无效的用户名', () => {
            const validator = new ConfigValidator_1.ConfigValidator();
            const result = validator.validate({ user: { username: '' } });
            (0, globals_1.expect)(result.valid).toBe(false);
            (0, globals_1.expect)(result.errors).toContain('用户名必须是非空字符串');
        });
        (0, globals_1.it)('应该检测无效的语言设置', () => {
            const validator = new ConfigValidator_1.ConfigValidator();
            // 使用 as any 绕过类型检查
            const result = validator.validate({ user: { language: 'invalid' } });
            (0, globals_1.expect)(result.valid).toBe(false);
        });
        (0, globals_1.it)('应该检测无效的 SD 值', () => {
            const validator = new ConfigValidator_1.ConfigValidator();
            const result = validator.validate({ device: { defaultSD: -5 } });
            (0, globals_1.expect)(result.valid).toBe(false);
            (0, globals_1.expect)(result.errors).toContain('SD值必须为正数');
        });
    });
});
(0, globals_1.describe)('ConfigValidator', () => {
    let validator;
    (0, globals_1.beforeEach)(() => {
        validator = new ConfigValidator_1.ConfigValidator();
    });
    (0, globals_1.describe)('User Configuration Validation', () => {
        (0, globals_1.it)('应该接受有效的用户配置', () => {
            const result = validator.validate({
                user: {
                    username: 'test-user',
                    language: 'zh-CN',
                    dateFormat: 'YYYY-MM-DD',
                },
            });
            (0, globals_1.expect)(result.valid).toBe(true);
        });
        (0, globals_1.it)('应该拒绝空用户名', () => {
            const result = validator.validate({ user: { username: '' } });
            (0, globals_1.expect)(result.valid).toBe(false);
        });
        (0, globals_1.it)('应该拒绝无效的语言', () => {
            const result = validator.validate({ user: { language: 'invalid' } });
            (0, globals_1.expect)(result.valid).toBe(false);
        });
    });
    (0, globals_1.describe)('Device Configuration Validation', () => {
        (0, globals_1.it)('应该接受有效的设备配置', () => {
            const result = validator.validate({
                device: {
                    defaultAnalyzer: 'Beckman AU5800',
                    defaultTest: 'ALT',
                    defaultTarget: 100,
                    defaultSD: 5,
                },
            });
            (0, globals_1.expect)(result.valid).toBe(true);
        });
        (0, globals_1.it)('应该拒绝负的 SD 值', () => {
            const result = validator.validate({ device: { defaultSD: -1 } });
            (0, globals_1.expect)(result.valid).toBe(false);
        });
        (0, globals_1.it)('应该警告负的靶值', () => {
            const result = validator.validate({ device: { defaultTarget: -100 } });
            (0, globals_1.expect)(result.warnings.length).toBeGreaterThan(0);
        });
    });
    (0, globals_1.describe)('Theme Configuration Validation', () => {
        (0, globals_1.it)('应该接受有效的主题配置', () => {
            const result = validator.validate({
                theme: {
                    mode: 'light',
                    fontSize: 'medium',
                    primaryColor: '#3b82f6',
                },
            });
            (0, globals_1.expect)(result.valid).toBe(true);
        });
        (0, globals_1.it)('应该接受有效的 HEX 颜色', () => {
            const result = validator.validate({ theme: { primaryColor: '#ff0000' } });
            (0, globals_1.expect)(result.valid).toBe(true);
        });
        (0, globals_1.it)('应该接受有效的 RGB 颜色', () => {
            const result = validator.validate({ theme: { primaryColor: 'rgb(255, 0, 0)' } });
            (0, globals_1.expect)(result.valid).toBe(true);
        });
    });
});
(0, globals_1.describe)('Configuration Persistence', () => {
    (0, globals_1.it)('应该在文件系统中保存配置', () => {
        const manager = new ConfigManager_1.ConfigManager(testConfigPath);
        // 修改配置
        manager.updateSection('user', { username: 'persistent-user' });
        // 检查文件是否存在
        (0, globals_1.expect)((0, fs_1.existsSync)(testConfigPath)).toBe(true);
        // 读取文件内容并验证
        const content = (0, fs_1.readFileSync)(testConfigPath, 'utf-8');
        (0, globals_1.expect)(content).toContain('persistent-user');
    });
    (0, globals_1.it)('应该从文件系统加载配置', () => {
        // 先创建一个配置文件
        const initialConfig = {
            user: { username: 'file-user' },
            device: ConfigTypes_1.DEFAULT_CONFIG.device,
            llm: ConfigTypes_1.DEFAULT_CONFIG.llm,
            export: ConfigTypes_1.DEFAULT_CONFIG.export,
            theme: ConfigTypes_1.DEFAULT_CONFIG.theme,
            lastVersion: '1.0.0',
            lastRun: Date.now(),
            guideCompleted: false,
        };
        // 确保目录存在
        const dir = (0, path_1.join)(__dirname, '..');
        if (!(0, fs_1.existsSync)(dir)) {
            (0, fs_1.mkdirSync)(dir, { recursive: true });
        }
        (0, fs_1.writeFileSync)(testConfigPath, JSON.stringify(initialConfig, null, 2));
        // 创建新管理器实例以加载配置
        const manager = new ConfigManager_1.ConfigManager(testConfigPath);
        (0, globals_1.expect)(manager.getConfig().user.username).toBe('file-user');
    });
});
//# sourceMappingURL=config.test.js.map