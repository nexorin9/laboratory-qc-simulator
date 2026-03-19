# 完整示例 - Laboratory QC Simulator

本示例展示了完整的质控数据流程，包括数据生成、Westgard 规则检测和结果分析。

## 示例概览

- **分析仪**: Beckman AU5800
- **检测项目**: ALT (丙氨酸氨基转移酶)
- **质控水平**: Level 1, Level 2, Level 3 (全部3个水平)
- **运行次数**: 4 次运行，共 80 个数据点

## 完整流程

### 1. 数据生成

使用以下命令生成质控数据：

```bash
# Level 1 (低浓度)
node dist/cli.js generate --analyzer Beckman AU5800 --test ALT --count 20 --target 25 --sd 2.5

# Level 2 (中浓度)
node dist/cli.js generate --analyzer Beckman AU5800 --test ALT --count 20 --target 50 --sd 5

# Level 3 (高浓度)
node dist/cli.js generate --analyzer Beckman AU5800 --test ALT --count 20 --target 100 --sd 10
```

### 2. Westgard 规则检测

```bash
# 检测数据是否在控
node dist/cli.js detect --data 24.8,25.2,24.9,25.1,25.0,24.7,25.3,25.0,24.8,25.2,25.1,24.9,25.0,25.2,24.8,25.1,25.0,24.9,25.3,24.7 --mean 25 --sd 2.5
```

### 3. 完整 API 调用流程

```bash
# 生成数据
curl -X POST http://localhost:3000/api/generate \
  -H "Content-Type: application/json" \
  -d '{
    "analyzer": "Beckman AU5800",
    "test": "ALT",
    "targetValue": 25,
    "sd": 2.5,
    "runSize": 20
  }'

# 检测规则
curl -X POST http://localhost:3000/api/detect \
  -H "Content-Type: application/json" \
  -d '{
    "data": [24.8, 25.2, 24.9, 25.1, 25.0, 24.7, 25.3, 25.0, 24.8, 25.2, 25.1, 24.9, 25.0, 25.2, 24.8, 25.1, 25.0, 24.9, 25.3, 24.7],
    "mean": 25,
    "sd": 2.5
  }'
```

## Westgard 规则说明

| 规则 | 说明 | 意义 |
|------|------|------|
| 1_2s | 单值超过±2SD | 警告规则，提示可能失控 |
| 1_3s | 单值超过±3SD | 失控规则，必须处理 |
| 2_2s | 连续2次同侧超过±2SD | 系统误差 |
| R_4s | 同批2值差值超过±4SD | 随机误差 |
| 4_1s | 连续4次同侧超过±1SD | 系统误差 |
| 10_x | 连续10次同侧 | 系统偏移 |

## 质控图说明

完整的质控数据应包含以下可视化：

1. **Levey-Jennings 图**: 显示数据点随时间的变化
2. **控制限**: 标记±1SD, ±2SD, ±3SD
3. **违规标记**: 红色标记超出控制限的数据点

## 下一步

查看 `examples/test/` 目录中的测试数据，用于自动化测试。
