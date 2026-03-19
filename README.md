# Laboratory QC Simulator（检验质控模拟器）

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18-green.svg)
![TypeScript](https://img.shields.io/badge/typescript-%3E%3D5.0-blue.svg)

## 项目介绍

Laboratory QC Simulator 是一个专门用于**检验科室质控工作**的模拟器，利用 LLM（大语言模型）生成符合监管标准的完美质控数据。主要面向：

- **新设备验收测试**：模拟设备安装后的质控数据，辅助验收
- **质控规则验证**：测试 Westgard 多规则检测算法的准确性
- **培训教材生成**：生成带规律的示例数据，用于新人培训
- **质控系统测试**：模拟各种变异模式，测试质控系统的告警能力

## 功能列表

| 功能模块 | 说明 |
|---------|------|
| **Westgard 规则检测** | 支持 1_2s, 1_3s, 2_2s, R_4s, 4_1s, 10_x 等经典规则 |
| **数据生成器** | 基于正态分布生成质控数据，支持靶值、SD、CV 参数配置 |
| **变异模拟引擎** | 支持随机变异、趋势变异、周期变异、偏移变异、漂移变异 |
| **LLM 模板生成** | 根据分析仪型号和检测项目自动生成初始质控数据模板 |
| **Web API 服务** | RESTful API 接口，便于集成到其他系统 |
| **Levey-Jennings 图** | 可视化质控图，直观展示数据分布和规则 violations |
| **CSV/Excel 导出** | 支持将质控数据导出为多种格式 |
| **CLI 工具** | 命令行工具，支持批量生成和检测 |

## 技术栈

- **后端**：Node.js + Express + TypeScript
- **前端**：原生 HTML/CSS/JavaScript + Chart.js
- **构建**：TypeScript + Jest + ESLint

## 安装使用

### 环境要求

- Node.js >= 18
- npm 或 yarn

### 安装依赖

```bash
cd laboratory-qc-simulator
npm install
```

### 环境配置（可选）

```bash
cp .env.example .env
# 编辑 .env 填写 LLM API Key（如使用 LLM 模板生成功能）
```

### 启动开发服务器

```bash
npm run dev
```

访问 `http://localhost:3000` 查看 Web 界面。

### 运行测试

```bash
npm test
```

### 运行 Lint

```bash
npm run lint
```

### 构建项目

```bash
npm run build
```

## 文档和示例

### 在线文档

- **[API 文档](docs/API.md)** - 完整的 REST API 接口说明
- **[常见问题](docs/FAQ.md)** - 安装、配置和使用问题解答

### 示例数据

示例数据文件位于 `examples/` 目录：

| 文件 | 描述 | 用途 |
|------|------|------|
| `basic-example.json` | 基本质控数据（随机变异） | 新手入门、基本测试 |
| `trend-example.json` | 趋势变异示例 | 演示趋势性偏移 |
| `shift-example.json` | 偏移变异示例 | 演示系统偏移 |
| `config-example.json` | 配置文件示例 | 参考配置格式 |

运行示例：

```bash
# 使用示例数据检测规则
npx ts-node src/cli.ts detect --data=examples/basic-example.json

# 导出示例数据为 CSV
npx ts-node src/cli.ts export --input=examples/basic-example.json --format=csv
```

## 快速开始

### Web 界面使用

1. 启动服务器后访问 `http://localhost:3000`
2. 配置分析仪（型号、检测项目）
3. 设置质控参数（靶值、SD、数据点数）
4. 点击"生成数据"获取质控数据
5. 点击"检测规则"检查 Westgard 警告

### CLI 使用示例

```bash
# 生成质控数据
npm run generate -- --analyzer AU5800 --test ALT --count 20 --output data.json

# 检测规则
npm run detect -- --data=data.json
```

## API 文档

详细的 API 文档请参考：[docs/API.md](docs/API.md)

### 1. 生成质控数据

```
POST /api/v1/generate
Content-Type: application/json

{
  "analyzer": "Beckman AU5800",
  "test": "ALT",
  "targetValue": 25,
  "sd": 2.5,
  "count": 20,
  "variation": {
    "type": "random"
  }
}
```

### 2. 规则检测

```
POST /api/v1/detect
Content-Type: application/json

{
  "data": [24.5, 25.2, 26.1, ...],
  "controlLimits": {
    "mean": 25,
    "sd": 2.5
  },
  "rules": ["1_2s", "1_3s", "2_2s", "R_4s", "4_1s", "10_x"]
}
```

### 3. 获取模板列表

```
GET /api/v1/templates
```

所有 API 路径以 `/api/v1` 为前缀。

## 关键技术：Westgard 规则

本项目实现的经典 Westgard 多规则检测系统，包括：

| 规则 | 含义 | 临床意义 |
|-----|------|---------|
| **1_2s** | 单值超 2SD | 警告信号，可能偏差 |
| **1_3s** | 单值超 3SD | 违反，系统误差 |
| **2_2s** | 连续2次超2SD | 违反，系统误差 |
| **R_4s** | 同批2值差超4SD | 违反，随机误差 |
| **4_1s** | 连续4次超1SD | 违反，系统误差 |
| **10_x** | 连续10次同侧 | 违反，系统误差 |

## 目录结构

```
laboratory-qc-simulator/
├── src/
│   ├── server.ts           # Express 服务器
│   ├── rules/              # Westgard 规则引擎
│   ├── generators/         # 数据生成器
│   ├── utils/              # 工具函数
│   └── public/             # Web 静态资源
├── templates/
│   ├── analyzers/          # 分析仪预设模板
│   └── diagnostics/        # 诊断建议库
├── data/                   # 运行时数据
├── tests/                  # 单元测试
├── docs/                   # 文档
│   ├── API.md              # API 接口文档
│   └── FAQ.md              # 常见问题
├── examples/               # 示例数据
│   ├── basic-example.json  # 基本示例（随机变异）
│   ├── trend-example.json  # 趋势变异示例
│   ├── shift-example.json  # 偏移变异示例
│   ├── config-example.json # 配置文件示例
│   └── README.md           # 示例数据说明
├── package.json
└── README.md
```

## 许可证

MIT License - See [LICENSE](LICENSE) file for details.

---

## 项目总结

详细项目总结请参考: [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md)

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
