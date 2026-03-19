"use strict";
/**
 * EnvValidator 单元测试
 *
 * 验证环境变量管理功能的正确性
 */
Object.defineProperty(exports, "__esModule", { value: true });
// 需要清理的环境变量列表
const ENV_VARS_TO_CLEAN = [
    'PORT',
    'LLM_API_KEY',
    'OPENAI_API_KEY',
    'LLM_BASE_URL',
    'LLM_MODEL',
];
// 在所有测试前保存环境变量
const originalEnv = {};
describe('EnvValidator', () => {
    let validator;
    // 在所有测试前保存环境变量
    beforeAll(() => {
        // 保存原始环境变量
        for (const key of ENV_VARS_TO_CLEAN) {
            originalEnv[key] = process.env[key];
        }
    });
    // 在每个测试前重置环境变量
    beforeEach(() => {
        // 重置所有需要清理的环境变量
        for (const key of ENV_VARS_TO_CLEAN) {
            delete process.env[key];
        }
        // 重新加载模块
        jest.resetModules();
        const { EnvValidator } = require('../src/utils/EnvValidator');
        validator = new EnvValidator();
    });
    // 在所有测试后恢复环境变量
    afterAll(() => {
        // 恢复原始环境变量
        for (const key of ENV_VARS_TO_CLEAN) {
            if (originalEnv[key] !== undefined) {
                process.env[key] = originalEnv[key];
            }
            else {
                delete process.env[key];
            }
        }
    });
    describe('REQUIRED_ENV_VARS', () => {
        it('应该包含必需的环境变量', () => {
            const { REQUIRED_ENV_VARS } = require('../src/utils/EnvValidator');
            expect(REQUIRED_ENV_VARS).toContain('PORT');
        });
    });
    describe('RECOMMENDED_ENV_VARS', () => {
        it('应该包含推荐的环境变量', () => {
            const { RECOMMENDED_ENV_VARS } = require('../src/utils/EnvValidator');
            expect(RECOMMENDED_ENV_VARS).toContain('LLM_API_KEY');
            expect(RECOMMENDED_ENV_VARS).toContain('OPENAI_API_KEY');
            expect(RECOMMENDED_ENV_VARS).toContain('LLM_BASE_URL');
        });
    });
    describe('validateRequiredVars', () => {
        it('所有必需变量都存在时不应有错误', () => {
            process.env.PORT = '3000';
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(0);
            expect(result.valid).toBe(true);
        });
        it('缺失 PORT 变量时应报错', () => {
            delete process.env.PORT;
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(1);
            expect(result.errors[0].variable).toBe('PORT');
            expect(result.errors[0].severity).toBe('error');
        });
    });
    describe('validatePort', () => {
        it('有效端口号不应有错误', () => {
            process.env.PORT = '3000';
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(0);
        });
        it('端口号为字符串时应解析成功', () => {
            process.env.PORT = '8080';
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(0);
        });
        it('端口号超出范围应报错', () => {
            process.env.PORT = '70000';
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(1);
            expect(result.errors[0].variable).toBe('PORT');
        });
        it('端口号为负数应报错', () => {
            process.env.PORT = '-1';
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(1);
        });
        it('端口号为非数字应报错', () => {
            process.env.PORT = 'abc';
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(1);
            expect(result.errors[0].message).toContain('必须是数字');
        });
        it('系统端口 (1024以下) 应有警告', () => {
            process.env.PORT = '80';
            const result = validator.validateAll();
            expect(result.warnings).toHaveLength(1);
            expect(result.warnings[0].variable).toBe('PORT');
            expect(result.warnings[0].severity).toBe('warning');
        });
    });
    describe('validateLLMConfig', () => {
        it('空 API key 不应有错误', () => {
            process.env.PORT = '3000'; // 确保 PORT 存在
            delete process.env.LLM_API_KEY;
            delete process.env.OPENAI_API_KEY;
            delete process.env.LLM_BASE_URL;
            delete process.env.LLM_MODEL;
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(0);
        });
        it('过短的 API key 应有警告', () => {
            process.env.PORT = '3000'; // 确保 PORT 存在
            process.env.LLM_API_KEY = 'short';
            delete process.env.OPENAI_API_KEY;
            delete process.env.LLM_BASE_URL;
            delete process.env.LLM_MODEL;
            const result = validator.validateAll();
            // 检查是否有 LLM_API_KEY 警告
            const llmWarning = result.warnings.find((w) => w.variable === 'LLM_API_KEY');
            expect(llmWarning).toBeDefined();
            expect(llmWarning?.severity).toBe('warning');
        });
        it('无效的 LLM_BASE_URL 应有警告', () => {
            process.env.PORT = '3000'; // 确保 PORT 存在
            process.env.LLM_BASE_URL = 'not-a-valid-url';
            delete process.env.LLM_API_KEY;
            delete process.env.OPENAI_API_KEY;
            delete process.env.LLM_MODEL;
            const result = validator.validateAll();
            // 检查是否有 LLM_BASE_URL 警告
            const llmWarning = result.warnings.find((w) => w.variable === 'LLM_BASE_URL');
            expect(llmWarning).toBeDefined();
            expect(llmWarning?.severity).toBe('warning');
        });
        it('有效的 LLM_BASE_URL 不应有错误', () => {
            process.env.PORT = '3000'; // 确保 PORT 存在
            process.env.LLM_BASE_URL = 'https://api.anthropic.com/v1';
            delete process.env.LLM_API_KEY;
            delete process.env.OPENAI_API_KEY;
            delete process.env.LLM_MODEL;
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(0);
        });
        it('LLM_API_KEY 存在但 LLM_MODEL 缺失应有警告', () => {
            process.env.PORT = '3000'; // 确保 PORT 存在
            process.env.LLM_API_KEY = 'valid-key-here';
            delete process.env.OPENAI_API_KEY;
            delete process.env.LLM_BASE_URL;
            delete process.env.LLM_MODEL;
            const result = validator.validateAll();
            const modelWarning = result.warnings.find((w) => w.variable === 'LLM_MODEL');
            expect(modelWarning).toBeDefined();
        });
    });
    describe('formatResult', () => {
        it('应返回格式化的错误消息', () => {
            delete process.env.PORT;
            const formatted = validator.formatResult();
            expect(formatted).toContain('PORT');
            expect(formatted).toContain('错误');
        });
        it('所有变量都正确时应返回通过消息', () => {
            process.env.PORT = '3000';
            delete process.env.LLM_API_KEY;
            delete process.env.OPENAI_API_KEY;
            delete process.env.LLM_BASE_URL;
            delete process.env.LLM_MODEL;
            const formatted = validator.formatResult();
            expect(formatted).toContain('环境变量验证通过');
        });
    });
    describe('getErrorMessages', () => {
        it('应返回错误消息数组', () => {
            delete process.env.PORT;
            validator.validateAll();
            const messages = validator.getErrorMessages();
            expect(Array.isArray(messages)).toBe(true);
            expect(messages).toContainEqual(expect.stringContaining('PORT'));
        });
    });
    describe('getWarningMessages', () => {
        it('应返回警告消息数组', () => {
            process.env.PORT = '80'; // 系统端口警告
            delete process.env.LLM_API_KEY;
            delete process.env.OPENAI_API_KEY;
            delete process.env.LLM_BASE_URL;
            delete process.env.LLM_MODEL;
            validator.validateAll();
            const messages = validator.getWarningMessages();
            expect(Array.isArray(messages)).toBe(true);
        });
    });
    describe('checkEnvironment', () => {
        it('所有必需变量都存在时应返回 true', () => {
            process.env.PORT = '3000';
            delete process.env.LLM_API_KEY;
            delete process.env.OPENAI_API_KEY;
            delete process.env.LLM_BASE_URL;
            delete process.env.LLM_MODEL;
            const { checkEnvironment } = require('../src/utils/EnvValidator');
            const result = checkEnvironment();
            expect(result).toBe(true);
        });
        it('缺失必需变量时应返回 false', () => {
            delete process.env.PORT;
            delete process.env.LLM_API_KEY;
            delete process.env.OPENAI_API_KEY;
            delete process.env.LLM_BASE_URL;
            delete process.env.LLM_MODEL;
            const { checkEnvironment } = require('../src/utils/EnvValidator');
            const result = checkEnvironment();
            expect(result).toBe(false);
        });
    });
    describe('getEnvVar', () => {
        it('应返回存在的环境变量', () => {
            process.env.TEST_VAR = 'test-value';
            const { getEnvVar } = require('../src/utils/EnvValidator');
            const value = getEnvVar('TEST_VAR');
            expect(value).toBe('test-value');
        });
        it('应返回默认值当变量不存在时', () => {
            delete process.env.TEST_VAR;
            const { getEnvVar } = require('../src/utils/EnvValidator');
            const value = getEnvVar('NON_EXISTENT_VAR', 'default');
            expect(value).toBe('default');
        });
        it('缺失必需变量时应抛出错误', () => {
            delete process.env.NON_EXISTENT_VAR;
            const { getEnvVar } = require('../src/utils/EnvValidator');
            expect(() => {
                getEnvVar('NON_EXISTENT_VAR', undefined, true);
            }).toThrow();
        });
    });
    describe('边界情况', () => {
        it('应处理空字符串 PORT', () => {
            process.env.PORT = '';
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(1);
        });
        it('应处理零值 PORT', () => {
            process.env.PORT = '0';
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(1);
        });
        it('应处理最大有效端口', () => {
            process.env.PORT = '65535';
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(0);
        });
        it('应处理最小有效端口', () => {
            process.env.PORT = '1';
            const result = validator.validateAll();
            expect(result.errors).toHaveLength(0);
        });
    });
});
//# sourceMappingURL=env.validator.test.js.map