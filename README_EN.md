# Laboratory QC Simulator

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18-green.svg)
![TypeScript](https://img.shields.io/badge/typescript-%3E%3D5.0-blue.svg)

## Introduction

Laboratory QC Simulator is a specialized simulator for **clinical laboratory quality control work**, leveraging LLM (Large Language Model) to generate perfect QC data that complies with regulatory standards. It primarily targets:

- **New equipment acceptance testing**: Simulating QC data after equipment installation for acceptance assistance
- **QC rule validation**: Testing the accuracy of Westgard multi-rule detection algorithms
- **Training material generation**: Generating example data with patterns for新人 training
- **QC system testing**: Simulating various变异 patterns to test the alerting capability of QC systems

## Features

| Module | Description |
|--------|-------------|
| **Westgard Rule Detection** | Supports classic rules: 1_2s, 1_3s, 2_2s, R_4s, 4_1s, 10_x |
| **Data Generator** | Generates QC data based on normal distribution, supports target value, SD, CV parameter configuration |
| **Variation Simulation Engine** | Supports random variation, trend variation, cyclic variation, shift variation, drift variation |
| **LLM Template Generation** | Automatically generates initial QC data templates based on analyzer model and test item |
| **Web API Service** | RESTful API interface for easy integration into other systems |
| **Levey-Jennings Chart** | Visual QC plot showing data distribution and rule violations |
| **CSV/Excel Export** | Supports exporting QC data to multiple formats |
| **CLI Tool** | Command-line tool supporting batch generation and detection |

## Tech Stack

- **Backend**: Node.js + Express + TypeScript
- **Frontend**: Native HTML/CSS/JavaScript + Chart.js
- **Build**: TypeScript + Jest + ESLint

## Installation & Usage

### Requirements

- Node.js >= 18
- npm or yarn

### Install Dependencies

```bash
cd laboratory-qc-simulator
npm install
```

### Environment Configuration (Optional)

```bash
cp .env.example .env
# Edit .env and fill in the LLM API Key (if using LLM template generation)
```

### Start Development Server

```bash
npm run dev
```

Visit `http://localhost:3000` to view the web interface.

### Run Tests

```bash
npm test
```

### Run Lint

```bash
npm run lint
```

### Build Project

```bash
npm run build
```

## Documentation & Examples

### Online Documentation

- **[API Documentation](docs/API.md)** - Complete REST API interface specifications
- **[FAQ](docs/FAQ.md)** - Answers to installation, configuration, and usage questions

### Example Data

Example data files are located in the `examples/` directory:

| File | Description | Purpose |
|------|-------------|---------|
| `basic-example.json` | Basic QC data (random variation) | Beginner entry, basic testing |
| `trend-example.json` | Trend variation example | Demonstrating trend shifts |
| `shift-example.json` | Shift variation example | Demonstrating systematic shift |
| `config-example.json` | Configuration file example | Reference for configuration format |

Running examples:

```bash
# Detect rules using example data
npx ts-node src/cli.ts detect --data=examples/basic-example.json

# Export example data to CSV
npx ts-node src/cli.ts export --input=examples/basic-example.json --format=csv
```

## Quick Start

### Web Interface Usage

1. After starting the server, visit `http://localhost:3000`
2. Configure the analyzer (model, test item)
3. Set QC parameters (target value, SD, number of data points)
4. Click "Generate Data" to get QC data
5. Click "Detect Rules" to check Westgard warnings

### CLI Usage Examples

```bash
# Generate QC data
npm run generate -- --analyzer AU5800 --test ALT --count 20 --output data.json

# Detect rules
npm run detect -- --data=data.json
```

## API Documentation

Detailed API documentation is available at: [docs/API.md](docs/API.md)

### 1. Generate QC Data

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

### 2. Rule Detection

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

### 3. Get Template List

```
GET /api/v1/templates
```

All API paths are prefixed with `/api/v1`.

## Key Technology: Westgard Rules

This project implements the classic Westgard multi-rule detection system:

| Rule | Meaning | Clinical Significance |
|------|---------|----------------------|
| **1_2s** | Single value exceeds 2SD | Warning signal, possible deviation |
| **1_3s** | Single value exceeds 3SD | Violation, systematic error |
| **2_2s** | Two consecutive values exceed 2SD | Violation, systematic error |
| **R_4s** | Two values in same batch differ by more than 4SD | Violation, random error |
| **4_1s** | Four consecutive values exceed 1SD | Violation, systematic error |
| **10_x** | Ten consecutive values on same side | Violation, systematic error |

## Directory Structure

```
laboratory-qc-simulator/
├── src/
│   ├── server.ts           # Express server
│   ├── rules/              # Westgard rule engine
│   ├── generators/         # Data generators
│   ├── utils/              # Utility functions
│   └── public/             # Web static resources
├── templates/
│   ├── analyzers/          # Analyzer preset templates
│   └── diagnostics/        # Diagnostic suggestion library
├── data/                   # Runtime data
├── tests/                  # Unit tests
├── docs/                   # Documentation
│   ├── API.md              # API interface documentation
│   └── FAQ.md              # Frequently asked questions
├── examples/               # Example data
│   ├── basic-example.json  # Basic example (random variation)
│   ├── trend-example.json  # Trend variation example
│   ├── shift-example.json  # Shift variation example
│   ├── config-example.json # Configuration file example
│   └── README.md           # Example data description
├── package.json
└── README.md
```

## License

MIT License - See [LICENSE](LICENSE) file for details.

---

## Project Summary

For detailed project summary, please refer to: [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md)

---

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
