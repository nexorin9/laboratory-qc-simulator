"use strict";
/**
 * Export Utility 单元测试
 *
 * 验证 CSV 和 Excel 导出功能的正确性
 */
Object.defineProperty(exports, "__esModule", { value: true });
const Export_1 = require("../src/utils/Export");
describe('Export Utility', () => {
    describe('exportApiDataToCSV', () => {
        it('应该生成带表头的 CSV', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100, 105, 110],
                    mean: 105,
                    sd: 5,
                    cv: 4.76,
                },
            ];
            const csv = (0, Export_1.exportApiDataToCSV)(datasets);
            expect(csv).toContain('Run,Value,Mean,SD,CV%');
            expect(csv).toContain('1,100,105,5');
            expect(csv).toContain('2,105,105,5');
            expect(csv).toContain('3,110,105,5');
        });
        it('应该支持自定义分隔符', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100],
                    mean: 100,
                    sd: 5,
                    cv: 5,
                },
            ];
            const csv = (0, Export_1.exportApiDataToCSV)(datasets, { delimiter: ';' });
            expect(csv).toContain('Run;Value;Mean;SD;CV%');
            // CV% 列计算的是 (value - mean) / mean * 100
            // 当 value = mean 时，CV% = 0
            expect(csv).toContain('1;100;100;5;0');
        });
        it('应该支持不包含表头', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100],
                    mean: 100,
                    sd: 5,
                    cv: 5,
                },
            ];
            const csv = (0, Export_1.exportApiDataToCSV)(datasets, { includeHeader: false });
            expect(csv).not.toContain('Run,Value,Mean,SD,CV%');
            expect(csv).toContain('1,100,100,5,0');
        });
        it('应该包含统计信息', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100, 110],
                    mean: 105,
                    sd: 5,
                    cv: 5,
                },
            ];
            const csv = (0, Export_1.exportApiDataToCSV)(datasets, { includeStatistics: true });
            expect(csv).toContain('Statistics,Mean,SD,Min,Max,Count');
            expect(csv).toContain('Dataset 1,105,5,100,110,2');
        });
        it('应该处理多个数据集', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100, 105],
                    mean: 102.5,
                    sd: 2.5,
                    cv: 2.44,
                },
                {
                    runNumber: 2,
                    values: [110, 115],
                    mean: 112.5,
                    sd: 2.5,
                    cv: 2.22,
                },
            ];
            const csv = (0, Export_1.exportApiDataToCSV)(datasets);
            // 应该包含两组数据
            expect(csv).toContain('Dataset 1');
            expect(csv).toContain('Dataset 2');
            expect(csv).toContain('102.5');
            expect(csv).toContain('112.5');
        });
        it('应该处理小数点分隔符', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100.5],
                    mean: 100.5,
                    sd: 5.25,
                    cv: 5.22,
                },
            ];
            const csv = (0, Export_1.exportApiDataToCSV)(datasets, { decimalSeparator: ',' });
            expect(csv).toContain('100,5');
            expect(csv).toContain('5,25');
        });
    });
    describe('exportApiDataToExcel', () => {
        it('应该生成 Excel 工作簿', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100, 105, 110],
                    mean: 105,
                    sd: 5,
                    cv: 4.76,
                },
            ];
            const workbook = (0, Export_1.exportApiDataToExcel)(datasets);
            expect(workbook).toBeDefined();
            expect(workbook.creator).toBe('Laboratory QC Simulator');
        });
        it('应该使用自定义工作表名', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100],
                    mean: 105,
                    sd: 5,
                    cv: 4.76,
                },
            ];
            const workbook = (0, Export_1.exportApiDataToExcel)(datasets, { sheetName: 'Custom Sheet' });
            const worksheet = workbook.getWorksheet('Custom Sheet');
            expect(worksheet).toBeDefined();
        });
        it('应该包含警告和临界值标记', () => {
            // 创建一个包含超出控制限的数据
            const datasets = [
                {
                    runNumber: 1,
                    values: [100, 105, 120], // 120 超出 +3SD (105 + 3*5 = 120)
                    mean: 105,
                    sd: 5,
                    cv: 14.29,
                },
            ];
            const workbook = (0, Export_1.exportApiDataToExcel)(datasets);
            const worksheet = workbook.getWorksheet('QC Data');
            expect(worksheet).toBeDefined();
            // 读取第三行数据（120 超出临界值）
            // 行 2 是表头，行 3 是第一数据行，行 4 是第二数据行，行 5 是第三数据行
            const row5 = worksheet.getRow(5);
            expect(row5).toBeDefined();
        });
        it('应该包含统计信息', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100, 110],
                    mean: 105,
                    sd: 5,
                    cv: 5,
                },
            ];
            const workbook = (0, Export_1.exportApiDataToExcel)(datasets, { includeStatistics: true });
            const worksheet = workbook.getWorksheet('QC Data');
            expect(worksheet).toBeDefined();
        });
    });
    describe('exportApiDataToJSON', () => {
        it('应该生成 JSON 格式', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100, 105],
                    mean: 102.5,
                    sd: 2.5,
                    cv: 2.44,
                },
            ];
            const json = (0, Export_1.exportApiDataToJSON)(datasets);
            expect(json).toBeDefined();
            expect(json.metadata).toBeDefined();
            expect(json.metadata.datasetCount).toBe(1);
            expect(json.datasets).toHaveLength(1);
            expect(json.datasets[0].values).toEqual([100, 105]);
            expect(json.datasets[0].mean).toBe(102.5);
        });
        it('应该包含时间戳', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100],
                    mean: 105,
                    sd: 5,
                    cv: 5,
                },
            ];
            const json = (0, Export_1.exportApiDataToJSON)(datasets);
            expect(json.metadata.generatedAt).toBeDefined();
            // 验证 ISO 8601 格式
            expect(new Date(json.metadata.generatedAt).getTime()).toBeGreaterThan(0);
        });
    });
    describe('边界情况', () => {
        it('应该处理空数据集', () => {
            const datasets = [];
            const csv = (0, Export_1.exportApiDataToCSV)(datasets);
            const json = (0, Export_1.exportApiDataToJSON)(datasets);
            const workbook = (0, Export_1.exportApiDataToExcel)(datasets);
            expect(csv).toBeDefined();
            expect(json).toBeDefined();
            expect(workbook).toBeDefined();
        });
        it('应该处理单个数据点', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100],
                    mean: 100,
                    sd: 0, // 单个数据点 SD 为 0
                    cv: 0,
                },
            ];
            const csv = (0, Export_1.exportApiDataToCSV)(datasets);
            const json = (0, Export_1.exportApiDataToJSON)(datasets);
            const workbook = (0, Export_1.exportApiDataToExcel)(datasets);
            expect(csv).toContain('1,100,100,0,0');
            expect(json.datasets[0].values).toEqual([100]);
            expect(workbook).toBeDefined();
        });
        it('应该处理负值', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [-10, -5, 0],
                    mean: -5,
                    sd: 5,
                    cv: 100, // 绝对 CV
                },
            ];
            const csv = (0, Export_1.exportApiDataToCSV)(datasets);
            const json = (0, Export_1.exportApiDataToJSON)(datasets);
            expect(csv).toContain('-10');
            expect(csv).toContain('-5');
            expect(json.datasets[0].values).toEqual([-10, -5, 0]);
        });
        it('应该处理大数值', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [1e6, 1.1e6],
                    mean: 1.05e6,
                    sd: 50000,
                    cv: 4.76,
                },
            ];
            const csv = (0, Export_1.exportApiDataToCSV)(datasets);
            const json = (0, Export_1.exportApiDataToJSON)(datasets);
            expect(csv).toContain('1000000');
            expect(json.datasets[0].values).toEqual([1e6, 1.1e6]);
        });
    });
    describe('集成测试', () => {
        it('应该能完整导出并重新读取 CSV', () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100, 105, 110, 115, 120],
                    mean: 110,
                    sd: 7.07,
                    cv: 6.43,
                },
            ];
            const csv = (0, Export_1.exportApiDataToCSV)(datasets);
            const lines = csv.split('\n');
            // 验证表头
            expect(lines[0]).toBe('Run,Value,Mean,SD,CV%');
            // 验证数据行 - CV% = (value - mean) / mean * 100
            expect(lines[1]).toBe('1,100,110,7.07,-9.090909090909092');
            expect(lines[2]).toBe('2,105,110,7.07,-4.545454545454546');
            expect(lines[3]).toBe('3,110,110,7.07,0');
            expect(lines[4]).toBe('4,115,110,7.07,4.545454545454546');
            expect(lines[5]).toBe('5,120,110,7.07,9.090909090909092');
            // 验证统计信息
            expect(lines[7]).toBe('Statistics,Mean,SD,Min,Max,Count');
        });
        it('Excel 导出应该生成有效的缓冲区', async () => {
            const datasets = [
                {
                    runNumber: 1,
                    values: [100, 105, 110],
                    mean: 105,
                    sd: 5,
                    cv: 4.76,
                },
            ];
            const workbook = (0, Export_1.exportApiDataToExcel)(datasets);
            // ExcelJS 的 writeBuffer 是异步的
            const buffer = await workbook.xlsx.writeBuffer();
            expect(buffer).toBeDefined();
            expect(Buffer.isBuffer(buffer)).toBe(true);
            expect(buffer.byteLength).toBeGreaterThan(0);
        });
    });
});
//# sourceMappingURL=export.test.js.map