# Laboratory QC Simulator API 文档

## 概述

Laboratory QC Simulator 提供了一组 RESTful API，用于生成质控数据、检测 Westgard 规则、导出数据等。所有 API 路径都以 `/api/v1` 作为前缀。

## 基础信息

- **基础 URL**: `http://localhost:3000/api/v1`
- **数据格式**: JSON
- **字符编码**: UTF-8

## 错误响应

所有 API 在发生错误时会返回标准错误格式：

```json
{
  "error": {
    "code": "INVALID_REQUEST",
    "message": "错误描述"
  }
}
```

HTTP 状态码说明：

| 状态码 | 说明 |
|--------|------|
| 200 | 请求成功 |
| 400 | 请求参数错误 |
| 500 | 服务器内部错误 |

---

## 1. 质控数据生成

### POST /api/v1/generate

生成质控数据，支持多种变异模式。

#### 请求参数

```json
{
  "analyzer": "Beckman AU5800",
  "test": "ALT",
  "target": 450,
  "sd": 15,
  "runSize": 20,
  "runCount": 10,
  "variation": {
    "type": "random",
    "amplitude": 1.0
  }
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| analyzer | string | 是 | 分析仪型号（如：Beckman AU5800） |
| test | string | 是 | 检测项目（如：ALT） |
| target | number | 是 | 靶值 |
| sd | number | 是 | 标准差 |
| runSize | number | 否 | 每批数据点数（默认：20） |
| runCount | number | 否 | 批次数（默认：10） |
| variation | object | 否 | 变异配置 |

#### 变异类型

**Random（随机变异）**
```json
{
  "type": "random"
}
```

**Trend（趋势变异）**
```json
{
  "type": "trend",
  "slope": 0.5
}
```

**Cycle（周期变异）**
```json
{
  "type": "cycle",
  "amplitude": 2.0,
  "period": 5
}
```

**Shift（偏移变异）**
```json
{
  "type": "shift",
  "shiftAmount": 10,
  "startPoint": 5
}
```

**Drift（漂移变异）**
```json
{
  "type": "drift",
  "driftRate": 0.1
}
```

#### 响应示例

```json
{
  "success": true,
  "data": {
    "analyzer": "Beckman AU5800",
    "test": "ALT",
    "target": 450,
    "sd": 15,
    "runs": [
      {
        "runNumber": 1,
        "dataPoints": [
          { "display": "1", "value": 448.23 },
          { "display": "2", "value": 452.15 }
        ]
      }
    ],
    "metadata": {
      "totalPoints": 200,
      "generatedAt": "2026-03-19T10:30:00Z"
    }
  }
}
```

---

## 2. Westgard 规则检测

### POST /api/v1/detect

检测生成的质控数据是否违反 Westgard 规则。

#### 请求参数

```json
{
  "runs": [
    {
      "runNumber": 1,
      "dataPoints": [
        {"display": "1", "value": 448.23},
        {"display": "2", "value": 452.15}
      ]
    }
  ],
  "target": 450,
  "sd": 15,
  "rules": ["1_2s", "1_3s", "2_2s", "R_4s", "4_1s", "10_x"]
}
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| runs | array | 是 | 质控数据批次 |
| target | number | 是 | 靶值 |
| sd | number | 是 | 标准差 |
| rules | array | 否 | 要检测的规则（默认：全部规则） |

#### 响应示例

```json
{
  "success": true,
  "data": {
    "runs": [
      {
        "runNumber": 1,
        "violations": [
          {
            "rule": "1_2s",
            "description": "单个质控值超出±2SD范围",
            "points": [{"display": "5", "value": 492.34}]
          }
        ]
      }
    ],
    "summary": {
      "totalRuns": 10,
      "runsWithViolations": 1,
      "totalViolations": 1
    }
  }
}
```

#### Westgard 规则说明

| 规则代码 | 说明 |
|----------|------|
| 1_2s | 单个质控值超出±2SD（警告规则） |
| 1_3s | 单个质控值超出±3SD（失控） |
| 2_2s | 连续2次质控值超出同侧±2SD（失控） |
| R_4s | 同一批内2个质控值相差超过4SD（失控） |
| 4_1s | 连续4次质控值超出同侧±1SD（失控） |
| 10_x | 连续10次质控值在同一侧（系统误差） |

---

## 3. 获取模板列表

### GET /api/v1/templates

获取所有预设的分析仪模板。

#### 响应示例

```json
{
  "success": true,
  "data": [
    {
      "id": "beckman-au5800",
      "name": "Beckman AU5800",
      "manufacturer": "Beckman Coulter",
      "model": "AU5800",
      "defaultTests": ["ALT", "AST", "ALP", "GGT", "TBIL", "DBIL", "TP", "ALB", "GLU", "CREA"]
    },
    {
      "id": "roche-cobas-c501",
      "name": "Roche cobas c 501",
      "manufacturer": "Roche Diagnostics",
      "model": "cobas c 501",
      "defaultTests": ["ALT", "AST", "ALP", "GGT", "TBIL", "HBA1C", "GLU", "CREA"]
    }
  ]
}
```

---

## 4. 获取模板详情

### GET /api/v1/templates/:analyzerId

获取特定分析仪的详细模板信息。

#### 路径参数

- `analyzerId`: 分析仪 ID（如：beckman-au5800）

#### 响应示例

```json
{
  "success": true,
  "data": {
    "analyzerInfo": {
      "name": "Beckman AU5800",
      "manufacturer": "Beckman Coulter",
      "model": "AU5800",
      "type": "chemistry analyzer"
    },
    "defaultTests": [
      {
        "code": "ALT",
        "name": "丙氨酸氨基转移酶",
        "unit": "U/L",
        "method": "IFCC"
      }
    ],
    "typicalControlLimits": {
      "normalLevel": {"target": 1.0, "SD": 0.1},
      "abnormalLevel": {"target": 2.0, "SD": 0.2}
    }
  }
}
```

---

## 5. 导出数据

### POST /api/v1/export/csv

将质控数据导出为 CSV 格式。

#### 请求参数

```json
{
  "runs": [...],
  "filename": "qc-data-20260319"
}
```

#### 响应

返回 CSV 文件下载。

### POST /api/v1/export/excel

将质控数据导出为 Excel 格式。

#### 请求参数

```json
{
  "runs": [...],
  "filename": "qc-data-20260319",
  "includeStatistics": true,
  "includeRules": true,
  "singleSheet": true
}
```

#### 响应

返回 Excel 文件下载。

---

## 6. 配置管理

### GET /api/v1/config

获取当前配置。

#### 响应示例

```json
{
  "success": true,
  "data": {
    "user": {"username": "guest", "language": "zh-CN"},
    "device": {
      "defaultAnalyzer": "Beckman AU5800",
      "defaultTest": "ALT",
      "defaultTarget": 450,
      "defaultSD": 15
    },
    "llm": {"apiKey": "", "endpoint": "https://api.claude.ai/v1"},
    "export": {"defaultFormat": "csv", "includeStatistics": true},
    "theme": {"mode": "light", "primaryColor": "#3b82f6"}
  }
}
```

### POST /api/v1/config

更新整个配置。

#### 请求参数

```json
{
  "user": {"username": "john"},
  "device": {"defaultTarget": 500}
}
```

### POST /api/v1/config/section/:section

更新配置的特定部分。

#### 路径参数

- `section`: 配置部分（user、device、llm、export、theme）

### POST /api/v1/config/reset

重置配置为默认值。

#### 请求参数

```json
{
  "section": "user"
}
```

### GET /api/v1/config/validate

验证配置的有效性。

#### 请求参数

```json
{
  "device": {"defaultSD": -5}
}
```

#### 响应示例

```json
{
  "valid": false,
  "errors": ["SD值必须为正数"],
  "warnings": []
}
```

---

## 命令行工具 API

CLI 工具也提供相同功能，使用方式：

```bash
# 生成质控数据
npm run generate -- --analyzer Beckman\ AU5800 --test ALT --count 20

# 检测规则
npm run detect -- --data data.json

# 导出数据
npm run export -- --input data.json --format csv
```

---

## 常用示例

### 完整的质控数据生成流程

```bash
# 1. 生成数据
curl -X POST http://localhost:3000/api/v1/generate \
  -H "Content-Type: application/json" \
  -d '{
    "analyzer": "Beckman AU5800",
    "test": "ALT",
    "target": 450,
    "sd": 15,
    "runSize": 20,
    "runCount": 10,
    "variation": {"type": "random"}
  }' > data.json

# 2. 检测规则
curl -X POST http://localhost:3000/api/v1/detect \
  -H "Content-Type: application/json" \
  -d '{
    "runs": [...],
    "target": 450,
    "sd": 15
  }'

# 3. 导出数据
curl -X POST http://localhost:3000/api/v1/export/csv \
  -H "Content-Type: application/json" \
  -d '{"runs": [...]}' > qc-data.csv
```

### 使用变异模式生成

```json
// 生成带趋势的数据
{
  "analyzer": "Beckman AU5800",
  "test": "ALT",
  "target": 450,
  "sd": 15,
  "runCount": 20,
  "variation": {
    "type": "trend",
    "slope": 0.3
  }
}
```
