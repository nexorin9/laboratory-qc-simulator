#!/bin/bash

# CLI 工具测试脚本
# 测试 generate 和 detect 命令

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
DIST_DIR="$PROJECT_DIR/dist"

echo "========================================"
echo "Laboratory QC Simulator CLI 测试"
echo "========================================"

# 检查 TypeScript 编译是否完成
if [ ! -d "$DIST_DIR" ]; then
    echo "错误: dist 目录不存在。请先运行 'npm run build'"
    exit 1
fi

# 检查 cli.js 是否存在
if [ ! -f "$DIST_DIR/cli.js" ]; then
    echo "错误: dist/cli.js 不存在。请先运行 'npm run build'"
    exit 1
fi

echo ""
echo "测试 1: 显示帮助信息"
echo "----------------------------------------"
node "$DIST_DIR/cli.js" --help

echo ""
echo "测试 2: 生成质控数据（JSON 格式）"
echo "----------------------------------------"
node "$DIST_DIR/cli.js" generate --count 10 --target 100 --sd 2 --seed 12345

echo ""
echo "测试 3: 生成质控数据（CSV 格式）"
echo "----------------------------------------"
node "$DIST_DIR/cli.js" generate --count 10 --target 100 --sd 2 --seed 12345 --format csv

echo ""
echo "测试 4: 生成质控数据并保存到文件"
echo "----------------------------------------"
node "$DIST_DIR/cli.js" generate --count 20 --target 100 --sd 2 --seed 12345 --output "$PROJECT_DIR/tmp/test-output.json"
if [ -f "$PROJECT_DIR/tmp/test-output.json" ]; then
    echo "文件保存成功！内容预览："
    head -20 "$PROJECT_DIR/tmp/test-output.json"
    rm -f "$PROJECT_DIR/tmp/test-output.json"
else
    echo "错误: 文件未创建"
    exit 1
fi

echo ""
echo "测试 5: Westgard 规则检测（正常数据）"
echo "----------------------------------------"
node "$DIST_DIR/cli.js" detect --data "100,101,99,102,98,101,99,100,100,100" --mean 100 --sd 2

echo ""
echo "测试 6: Westgard 规则检测（包含异常值）"
echo "----------------------------------------"
node "$DIST_DIR/cli.js" detect --data "100,101,99,150,98,101,99,100,100,100" --mean 100 --sd 2

echo ""
echo "测试 7: 检测结果保存到文件"
echo "----------------------------------------"
node "$DIST_DIR/cli.js" detect --data "100,101,99,150,98,101,99,100,100,100" --mean 100 --sd 2 --format csv --output "$PROJECT_DIR/tmp/detect-output.csv"
if [ -f "$PROJECT_DIR/tmp/detect-output.csv" ]; then
    echo "文件保存成功！内容预览："
    cat "$PROJECT_DIR/tmp/detect-output.csv"
    rm -f "$PROJECT_DIR/tmp/detect-output.csv"
else
    echo "错误: 文件未创建"
    exit 1
fi

echo ""
echo "测试 8: 生成带有变异的数据"
echo "----------------------------------------"
node "$DIST_DIR/cli.js" generate --count 30 --target 100 --sd 5 --seed 54321

echo ""
echo "测试 9: 测试分析仪和检测项目参数"
echo "----------------------------------------"
node "$DIST_DIR/cli.js" generate --analyzer "Beckman AU5800" --test "ALT" --count 15

echo ""
echo "测试 10: 使用 CV 参数而非 SD"
echo "----------------------------------------"
node "$DIST_DIR/cli.js" generate --target 100 --cv 5 --count 20 --seed 11111

echo ""
echo "========================================"
echo "所有 CLI 测试通过！"
echo "========================================"
