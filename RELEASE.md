# Laboratory QC Simulator v1.0.0 - GitHub Releases 发布说明

## 🎉 首次正式版本发布

**发布日期：** 2026-03-19
**版本号：** v1.0.0
**Node.js 要求：** >= 18

---

## 项目概述

Laboratory QC Simulator（检验质控模拟器）是一个专门用于**检验科室质控工作**的模拟器，利用 LLM（大语言模型）生成符合监管标准的完美质控数据。

### 主要用途

- **新设备验收测试**：模拟设备安装后的质控数据，辅助验收
- **质控规则验证**：测试 Westgard 多规则检测算法的准确性
- **培训教材生成**：生成带规律的示例数据，用于新人培训
- **质控系统测试**：模拟各种变异模式，测试质控系统的告警能力

---

## 🚀 核心功能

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

---

## 📁 项目结构

```
laboratory-qc-simulator/
├── src/                    # 源代码
│   ├── server.ts          # Express 服务器
│   ├── rules/             # Westgard 规则引擎
│   │   └── WestgardRules.ts
│   ├── generators/        # 数据生成器
│   │   ├── BasicDataGenerator.ts
│   │   ├── VariationEngine.ts
│   │   ├── LLMTemplateGenerator.ts
│   │   └── LLMAdvancedGenerator.ts
│   ├── utils/             # 工具函数
│   │   ├── Export.ts
│   │   ├── RuleDiagnostics.ts
│   │   ├── EnvValidator.ts
│   │   └── ChartGenerator.ts
│   ├── config/            # 配置管理
│   │   ├── ConfigManager.ts
│   │   ├── ConfigValidator.ts
│   │   └── ConfigTypes.ts
│   └── public/            # Web 静态资源
│       ├── index.html
│       └── styles.css
├── templates/
│   ├── analyzers/         # 分析仪预设模板
│   ├── diagnostics/       # 诊断建议库
│   └── llm/               # LLM prompt 模板
├── data/                  # 运行时数据
├── tests/                 # 单元测试
├── docs/                  # 文档
│   ├── API.md             # API 接口文档
│   └── FAQ.md             # 常见问题
├── examples/              # 示例数据
│   ├── basic-example.json
│   ├── trend-example.json
│   ├── shift-example.json
│   ├── config-example.json
│   └── README.md
├── package.json
├── tsconfig.json
├── LICENSE
└── README.md
```

---

## 🛠️ 技术栈

- **后端**：Node.js + Express + TypeScript
- **前端**：原生 HTML/CSS/JavaScript + Chart.js
- **构建**：TypeScript + Jest + ESLint + Prettier

---

## 📖 快速开始

### 安装依赖

```bash
cd laboratory-qc-simulator
npm install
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

---

## 🔌 API 文档

详细的 API 文档请参考：[docs/API.md](docs/API.md)

### 主要接口

- `POST /api/generate` - 生成质控数据
- `POST /api/detect` - 检测 Westgard 规则
- `GET /api/templates` - 获取模板列表
- `POST /api/export/csv` - 导出数据为 CSV
- `POST /api/export/excel` - 导出数据为 Excel

---

## 📊 Westgard 规则说明

| 规则代码 | 说明 | 临床意义 |
|----------|------|---------|
| **1_2s** | 单个质控值超出±2SD | 警告信号，可能偏差 |
| **1_3s** | 单个质控值超出±3SD | 违反，系统误差 |
| **2_2s** | 连续2次质控值超出同侧±2SD | 违反，系统误差 |
| **R_4s** | 同一批内2个质控值相差超过4SD | 违反，随机误差 |
| **4_1s** | 连续4次质控值超出同侧±1SD | 违反，系统误差 |
| **10_x** | 连续10次质控值在同一侧 | 违反，系统误差 |

---

## 📋 预设分析仪模板

- **Beckman AU5800** - Beckman Coulter 生化分析仪
- **Roche Cobas c501** - 罗氏 c501 分析仪
- **Siemens ADVIA 2400** - 西门子 ADVIA 2400 分析仪

---

## 🐛 已知问题

无

---

## 📅 变更日志

详细变更日志请参考：[CHANGELOG.md](CHANGELOG.md)

---

## 📄 许可证

MIT License - See [LICENSE](LICENSE) file for details.

---

## 💖 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |

---

## 🙏 致谢

- Westgard 多规则检测方法
- Chart.js 数据可视化库
- 所有使用和反馈的用户

---

**版本：** v1.0.0
**发布日期：** 2026-03-19
