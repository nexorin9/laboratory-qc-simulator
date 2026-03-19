# Laboratory QC Simulator 常见问题

## 通用问题

### 1. 什么是 Laboratory QC Simulator？

Laboratory QC Simulator 是一个专门用于检验科质控管理的模拟器工具。主要功能包括：

- **质控数据生成**：基于正态分布生成符合统计学原理的质控数据
- **变异模拟**：支持随机、趋势、周期、偏移、漂移等常见变异模式
- **Westgard 规则检测**：自动检测并标记违反质控规则的数据点
- **可视化展示**：提供质控图（Levey-Jennings 图）展示数据分布
- **数据导出**：支持 CSV 和 Excel 格式导出

### 2. 适用于哪些场景？

- **新设备验收测试**：模拟不同变异模式，验证设备性能
- **质控规则验证**：测试不同 Westgard 规则的灵敏度和特异性
- **人员培训**：为新入职检验人员提供质控学习材料
- **室内质控复核**：回顾性分析质控数据，查找潜在问题
- **室间质评准备**：模拟 EQA 样品测试结果

---

## 安装与配置

### 3. 如何安装？

```bash
cd laboratory-qc-simulator
npm install
```

### 4. 如何启动服务？

```bash
# 开发模式（带有热重载）
npm run dev

# 生产模式
npm start
```

服务默认运行在 `http://localhost:3000`

### 5. 如何配置环境变量？

复制 `.env.example` 到 `.env` 并填写必要的配置：

```bash
cp .env.example .env
```

可配置项：

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| LLM_API_KEY | LLM API 密钥（可选） | 空 |
| LLM_ENDPOINT | LLM API 端点 | https://api.claude.ai/v1 |
| LLM_MODEL | LLM 模型名称 | claude-3-5-sonnet |

---

## 使用问题

### 6. 如何生成质控数据？

访问 Web 界面，填写以下信息：

1. **分析仪**：选择分析仪型号（如 Beckman AU5800）
2. **检测项目**：选择检测项目（如 ALT）
3. **靶值**：输入靶值（如 450）
4. **SD 值**：输入标准差（如 15）
5. **生成参数**：
   - Run Size：每批数据点数（默认 20）
   - Run Count：批次数（默认 10）
6. **变异模式**（可选）：选择需要的变异类型

点击"生成数据"按钮。

### 7. 如何设置变异模式？

系统支持以下变异模式：

| 变异类型 | 说明 | 适用场景 |
|----------|------|----------|
| Random | 随机变异 | 正常质控数据模拟 |
| Trend | 趋势变异 | 试剂缓慢变质 |
| Cycle | 周期变异 | 仪器周期性波动 |
| Shift | 偏移变异 | 试剂更换引起的系统偏移 |
| Drift | 漂移变异 | 仪器缓慢漂移 |

### 8. Westgard 规则有哪些？

| 规则 | 含义 | 反应 |
|------|------|------|
| 1_2s | 单个质控值超出±2SD | 警告 |
| 1_3s | 单个质控值超出±3SD | 失控 |
| 2_2s | 连续2次超出同侧±2SD | 失控 |
| R_4s | 同批2值相差超过4SD | 失控 |
| 4_1s | 连续4次超出同侧±1SD | 失控 |
| 10_x | 连续10次在同一侧 | 系统误差 |

### 9. 如何解读规则检测结果？

**警告规则（1_2s）**：
- 提示实验室检查数据收集过程
- 可能是随机误差或测量问题

**失控规则（1_3s, 2_2s, R_4s, 4_1s, 10_x）**：
- 立即停止报告患者结果
- 检查设备状态、试剂、校准
- 排除问题后重新运行质控

### 10. 如何导出数据？

数据生成后，可以：

1. **导出为 CSV**：点击"导出 CSV"按钮
2. **导出为 Excel**：点击"导出 Excel"按钮

Excel 格式支持：
- 单工作表或多工作表
- 包含统计信息
- 包含规则检测结果

---

## 技术问题

### 11. 数据是如何生成的？

系统使用以下公式生成质控数据：

```
value = target + randomNormal(0, SD) * multiplier
```

其中 `randomNormal` 是基于 Box-Muller 变换的正态分布随机数生成器。

### 12. 变异是如何实现的？

- **趋势变异**：`value = value + (i * slope)`
- **周期变异**：`value = value + amplitude * sin(2π * i / period)`
- **偏移变异**：从指定点开始，`value = value + shiftAmount`
- **漂移变异**：`value = value + (i * driftRate)`

### 13. 支持哪些分析仪？

目前内置的分析仪模板：

- Beckman AU5800
- Roche Cobas c501
- Siemens ADVIA 2400

您可以使用"自定义"模板创建自己的分析仪配置。

### 14. 如何添加自定义分析仪？

通过 Web 界面：

1. 打开"设置"→"分析仪配置"
2. 选择"添加自定义分析仪"
3. 填写分析仪信息和默认检测项目

或者直接编辑 `templates/analyzers/custom.json`

### 15. 如何使用 CLI 工具？

```bash
# 生成数据
npm run generate -- --analyzer "Beckman AU5800" --test ALT --count 20

# 指定输出文件
npm run generate -- --analyzer AU5800 --test ALT --count 100 --output qc-data.json

# 生成带趋势的数据
npm run generate -- --analyzer AU5800 --test ALT --count 50 --variation trend --slope 0.5

# 检测规则
npm run detect -- --data qc-data.json

# 导出为 CSV
npm run export -- --input qc-data.json --format csv
```

---

## 性能问题

### 16. 支持多少数据点？

理论支持 unlimited 数据点，实际限制取决于浏览器/服务器内存：

- **浏览器端**：建议单次不超过 10,000 个数据点
- **服务器端**：可处理 100,000+ 数据点

### 17. 如何批量生成数据？

使用 CLI 工具：

```bash
# 生成 10 个不同项目的质控数据
for test in ALT AST ALP GGT TBIL; do
  npm run generate -- --analyzer AU5800 --test $test --count 200 --output "data/${test}.json"
done
```

---

## 集成问题

### 18. 如何集成到现有系统？

API 接口位于 `http://localhost:3000/api/v1/`：

- `/api/v1/generate` - 生成质控数据
- `/api/v1/detect` - 规则检测
- `/api/v1/export/csv` - 导出 CSV
- `/api/v1/export/excel` - 导出 Excel
- `/api/v1/templates` - 获取模板列表

### 19. 如何在其他程序中使用？

**Python 示例**：

```python
import requests
import json

# 生成数据
response = requests.post(
    'http://localhost:3000/api/v1/generate',
    json={
        'analyzer': 'Beckman AU5800',
        'test': 'ALT',
        'target': 450,
        'sd': 15,
        'runCount': 10
    }
)
data = response.json()

# 检测规则
detect_response = requests.post(
    'http://localhost:3000/api/v1/detect',
    json={
        'runs': data['data']['runs'],
        'target': 450,
        'sd': 15
    }
)
results = detect_response.json()
```

**JavaScript 示例**：

```javascript
const response = await fetch('http://localhost:3000/api/v1/generate', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({
    analyzer: 'Beckman AU5800',
    test: 'ALT',
    target: 450,
    sd: 15
  })
});
const data = await response.json();
```

---

## 故障排除

### 20. 服务无法启动

检查：

1. 端口 3000 是否被占用
2. Node.js 版本是否 >= 16
3. `node_modules` 是否完整安装

```bash
# 检查端口
netstat -ano | findstr :3000

# 重新安装依赖
rm -rf node_modules
npm install
```

### 21. 数据生成异常

可能原因：

1. SD 值为负数或 0
2. 靶值不是数字
3. 变异参数配置错误

检查控制台错误信息进行调试。

### 22. 规则检测无结果

确认：

1. 数据是否正确生成
2. 质控限（Mean, SD）是否正确设置
3. 是否选择了需要检测的规则

### 23. 导出文件打开异常

尝试：

1. 使用最新版 Excel/Google Sheets
2. 检查文件是否被其他程序占用
3. 重新生成数据后导出

---

## 定制与开发

### 24. 如何添加新规则？

编辑 `src/rules/WestgardRules.ts`：

```typescript
export const CUSTOM_RULES = {
  // 自定义规则实现
};
```

### 25. 如何修改界面？

前端代码位于 `src/public/`：

- `index.html` - 主页面
- `styles.css` - 样式
- `app.js` - 业务逻辑

### 26. 是否支持 Docker 部署？

是的，参考 `Dockerfile` 和 `docker-compose.yml`。

---

## 联系与支持

如需帮助，请：

1. 查阅文档 `docs/API.md`
2. 检查示例数据 `examples/`
3. 提交 Issue（GitHub）
