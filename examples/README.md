# Laboratory QC Simulator 示例数据说明

## 目录结构

```
examples/
├── basic-example.json      # 基本质控数据示例（随机变异）
├── trend-example.json      # 趋势变异示例数据
├── shift-example.json      # 偏移变异示例数据（HBA1C 检测）
├── config-example.json     # 配置文件示例
├── complete/               # 完成功能示例（推荐新手）
│   ├── qc-data.json        # 完整的质控数据示例
│   └── README.md           # 完整示例使用说明
└── test/                   # 自动化测试数据
    ├── westgard-test-cases.json   # Westgard 规则测试用例
    ├── generation-test-cases.json # 数据生成测试用例
    └── api-test-cases.json        # API 接口测试用例
```

## 示例数据文件

### 1. basic-example.json

**描述**：基本质控数据示例（随机变异）

**用途**：
- 新手入门，了解基本的数据格式
- 测试基本的规则检测功能
- 作为其他示例的参考格式

**特点**：
- 10 个 run，每个 run 20 个数据点
- 数据围绕靶值 450 随机分布
- SD 值为 15
- 无显著变异模式

### 2. trend-example.json

**描述**：趋势变异示例数据

**用途**：
- 演示趋势变异对质控的影响
- 测试 10_x 规则（连续同侧）
- 分析趋势性偏移的识别

**特点**：
- 模拟试剂缓慢变质导致的趋势性偏移
- 每个数据点增加 0.5 的趋势值
- 数据逐渐偏离靶值
- 可能触发多条 Westgard 规则

### 3. shift-example.json

**描述**：偏移变异示例数据（HBA1C 检测）

**用途**：
- 演示更换试剂批次的影响
- 测试 2_2s 和 R_4s 规则
- 分析阶跃式偏移的识别

**特点**：
- 模拟更换试剂导致的系统偏移
- 第 11 个数据点开始发生偏移（+0.15）
- 偏移前后的数据有明显分界
- 适合测试规则的响应速度

## 完成功能示例 (examples/complete/)

这是完整的示例目录，展示了从数据生成到规则检测的完整流程。

### 文件说明

- **qc-data.json**：包含 4 个 run 的完整质控数据，覆盖所有 3 个控制水平（Level 1/2/3）
- **README.md**：详细的使用说明，包括命令行和 API 调用示例

### 使用场景

1. 新手学习完整的工作流程
2. 演示项目功能
3. 测试完整的 API 调用流程

## 测试数据 (examples/test/)

这些数据专门用于自动化测试。

### 文件说明

- **westgard-test-cases.json**：Westgard 规则测试用例
  - In Control 数据测试
  - Out of Control 数据测试
  - 多规则触发测试

- **generation-test-cases.json**：数据生成测试用例
  - 正态分布生成测试
  - 其他分布类型测试
  - 变异引擎测试

- **api-test-cases.json**：API 接口测试用例
  - GET/POST 请求测试
  - 错误处理测试
  - 性能测试

### 使用场景

1. 单元测试的数据源
2. 集成测试的数据源
3. CI/CD 测试流程

## 配置文件示例

### config-example.json

完整的配置文件示例，包含：
- 用户设置（用户名、语言、日期格式）
- 设备设置（默认分析仪、检测项目、靶值、SD）
- 导出设置（默认格式、统计信息、规则显示）
- 主题设置（模式、颜色、字体大小）

## 使用方法

### 1. 通过 Web 界面导入

1. 启动服务：`npm start`
2. 访问 `http://localhost:3000`
3. 点击"导入数据"按钮
4. 选择示例文件上传

### 2. 通过 CLI 工具

```bash
# 查看示例数据
cat examples/basic-example.json

# 使用示例数据运行检测
node dist/cli.js detect --data 100,101,99,100,101,99,100,101,99,100 --mean 100 --sd 5

# 导出为 CSV
node dist/cli.js generate --analyzer AU5800 --test ALT --count 20 --output output.csv --format csv
```

### 3. 通过 API

```bash
# 生成数据
curl -X POST http://localhost:3000/api/generate \
  -H "Content-Type: application/json" \
  -d '{
    "analyzer": "Beckman AU5800",
    "test": "ALT",
    "targetValue": 100,
    "sd": 5,
    "runSize": 20
  }'

# 检测规则
curl -X POST http://localhost:3000/api/detect \
  -H "Content-Type: application/json" \
  -d '{
    "data": [100, 101, 99, 100, 101, 99, 100, 101, 99, 100],
    "mean": 100,
    "sd": 5
  }'

# 导出为 CSV
curl -X POST http://localhost:3000/api/export/csv \
  -H "Content-Type: application/json" \
  -d '{"data": [...]}' \
  --output data.csv
```

## Westgard 规则测试数据

完整的测试数据包含以下测试场景：

### In Control 场景（应在控）
- 1_2s 规则无 violation
- 1_3s 规则无 violation
- 2_2s 规则无 violation
- R_4s 规则无 violation
- 4_1s 规则无 violation
- 10_x 规则无 violation

### Out of Control 场景（应失控）
- 单值超过±3SD（1_3s）
- 连续2次同侧超过±2SD（2_2s）
- 同批2值差值超过±4SD（R_4s）
- 连续4次同侧超过±1SD（4_1s）
- 连续10次同侧（10_x）

## API 测试数据

包含完整的 API 测试用例：

- GET /api/health - 健康检查
- POST /api/generate - 数据生成
- POST /api/detect - 规则检测
- GET /api/templates - 模板列表
- GET /api/config - 配置获取
- POST /api/config - 配置更新

## 数据格式

### JSON 格式

```json
{
  "metadata": {
    "description": "数据描述",
    "analyzer": "分析仪型号",
    "test": "检测项目",
    "target": 靶值,
    "sd": 标准差
  },
  "runs": [
    {
      "runNumber": 批次数,
      "dataPoints": [
        {"display": "显示标签", "value": 数值}
      ]
    }
  ]
}
```

### 完整示例格式

```json
{
  "metadata": {
    "title": "示例数据",
    "analyzer": "Beckman AU5800",
    "test": "ALT",
    "targetValue": 25,
    "sd": 2.5
  },
  "runs": [
    {
      "runNumber": 1,
      "values": [24.8, 25.2, 24.9, 25.1, ...],
      "statistics": {
        "mean": 25.0,
        "sd": 0.2,
        "min": 24.7,
        "max": 25.3,
        "count": 20
      },
      "westgardStatus": "in_control",
      "westgardRules": [...]
    }
  ]
}
```

## 预期结果

### basic-example.json

- 大多数数据点应在 ±2SD 范围内
- 应该很少或没有规则 violation
- 数据分布应基本符合正态分布

### trend-example.json

- 随着 run 编号增加，数据应逐渐偏离靶值
- 可能触发 10_x 规则（连续同侧）
- 可能触发 4_1s 规则（连续超出±1SD同侧）

### shift-example.json

- 第 11 个数据点前后应有明显分界
- 可能触发 2_2s 规则（连续超出同侧±2SD）
- 可能触发 R_4s 规则（同批内数据相差过大）

### complete/qc-data.json

- 包含完整的 4 个 run
- 覆盖所有 3 个控制水平
- 所有规则检测结果正常

### test/westgard-test-cases.json

- 包含所有 Westgard 规则的测试用例
- 包含 in-control 和 out-of-control 场景
- 期望结果在 `expectedViolations` 和 `status` 字段中定义

## 自定义示例

您可以基于这些示例创建自己的测试数据：

1. 复制示例文件
2. 修改 `target` 和 `sd` 值
3. 更改 `analyzer` 和 `test` 字段
4. 添加或修改 `runs` 中的数据

## 更多信息

- API 文档：`docs/API.md`
- 常见问题：`docs/FAQ.md`
- GitHub：https://github.com/your-username/laboratory-qc-simulator
