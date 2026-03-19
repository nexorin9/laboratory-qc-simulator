# Laboratory QC Simulator CHANGELOG

## [1.0.0] - 2026-03-19

### 首次正式版本发布

#### 核心功能

- **Westgard 规则检测引擎**
  - 支持 1_2s（单值误差）规则
  - 支持 1_3s（单值失控）规则
  - 支持 2_2s（连续2次超2SD）规则
  - 支持 R_4s（同批2值超4SD）规则
  - 支持 4_1s（连续4次超1SD）规则
  - 支持 10_x（连续10次同侧）规则

- **数据生成器**
  - 基于正态分布生成质控数据
  - 支持均匀分布和三角分布
  - 支持靶值、SD、CV 参数配置
  - 支持数据点数量控制

- **变异模拟引擎**
  - 随机变异（Random Variation）
  - 趋势变异（Trend Variation）
  - 周期变异（Cycle Variation）
  - 偏移变异（Shift Variation）
  - 漂移变异（Drift Variation）

- **LLM 模板生成**
  - 支持分析仪型号和检测项目自动生成模板
  - 支持变异参数配置
  - 支持多 run 数据生成
  - 支持自然语言报告生成

- **Web API 服务**
  - RESTful API 接口设计
  - 支持 CORS 跨域访问
  - Zod 数据验证

- **Web UI**
  - 响应式布局设计
  - 质控数据展示表格
  - Westgard 规则检测结果高亮显示
  - Levey-Jennings 质控图可视化（使用 Chart.js）

- **导出功能**
  - CSV 格式导出
  - Excel 格式导出（支持多 sheet）

- **CLI 工具**
  - generate 命令（生成数据）
  - detect 命令（检测规则）
  - export 命令（导出数据）
  - 支持 JSON、CSV 输出格式

- **配置管理系统**
  - 用户配置管理
  - 设备设置管理
  - LLM 设置管理
  - 导出设置管理
  - 主题配置管理

- **诊断建议系统**
  - Westgard 规则诊断
  - 问题分类（随机/系统/操作员）
  - 诊断严重级别（warning/alert/critical/info）

#### 技术特性

- TypeScript 5.3.3
- Node.js >= 18
- Express 4.18.2
- Jest 单元测试
- ESLint 代码检查
- Prettier 代码格式化

#### 分析仪预设模板

- Beckman AU5800
- Roche Cobas c501
- Siemens ADVIA 2400

#### 文档

- API 文档（docs/API.md）
- 常见问题（docs/FAQ.md）
- 示例数据（examples/）

#### 许可证

MIT License

---

## [0.1.0] - 2026-03-19

### 预发布版本

- 项目初始化
- 基础结构搭建
- Westgard 规则核心算法实现
- 数据生成器基础功能
- 变异模拟引擎框架
- LLM 模板生成器
- Web API 服务基础框架
- CLI 工具原型
