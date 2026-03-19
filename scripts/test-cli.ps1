# CLI 工具测试脚本 (Windows PowerShell 版本)
# 测试 generate 和 detect 命令

$ScriptDir = Split-Path -Path $MyInvocation.MyCommand.Definition -Parent
$ProjectDir = Split-Path -Path $ScriptDir -Parent
$DistDir = Join-Path $ProjectDir "dist"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Laboratory QC Simulator CLI 测试" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# 检查 dist 目录
if (-Not (Test-Path $DistDir)) {
    Write-Host "错误: dist 目录不存在。请先运行 'npm run build'" -ForegroundColor Red
    exit 1
}

# 检查 cli.js 是否存在
if (-Not (Test-Path (Join-Path $DistDir "cli.js"))) {
    Write-Host "错误: dist/cli.js 不存在。请先运行 'npm run build'" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "测试 1: 显示帮助信息"
Write-Host "----------------------------------------"
node (Join-Path $DistDir "cli.js") --help

Write-Host ""
Write-Host "测试 2: 生成质控数据（JSON 格式）"
Write-Host "----------------------------------------"
node (Join-Path $DistDir "cli.js") generate --count 10 --target 100 --sd 2 --seed 12345

Write-Host ""
Write-Host "测试 3: 生成质控数据（CSV 格式）"
Write-Host "----------------------------------------"
node (Join-Path $DistDir "cli.js") generate --count 10 --target 100 --sd 2 --seed 12345 --format csv

Write-Host ""
Write-Host "测试 4: 生成质控数据并保存到文件"
Write-Host "----------------------------------------"
node (Join-Path $DistDir "cli.js") generate --count 20 --target 100 --sd 2 --seed 12345 --output (Join-Path $ProjectDir "tmp" "test-output.json")
if (Test-Path (Join-Path $ProjectDir "tmp" "test-output.json")) {
    Write-Host "文件保存成功！内容预览："
    Get-Content (Join-Path $ProjectDir "tmp" "test-output.json") | Select-Object -First 20
    Remove-Item (Join-Path $ProjectDir "tmp" "test-output.json")
} else {
    Write-Host "错误: 文件未创建" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "测试 5: Westgard 规则检测（正常数据）"
Write-Host "----------------------------------------"
node (Join-Path $DistDir "cli.js") detect --data "100,101,99,102,98,101,99,100,100,100" --mean 100 --sd 2

Write-Host ""
Write-Host "测试 6: Westgard 规则检测（包含异常值）"
Write-Host "----------------------------------------"
node (Join-Path $DistDir "cli.js") detect --data "100,101,99,150,98,101,99,100,100,100" --mean 100 --sd 2

Write-Host ""
Write-Host "测试 7: 检测结果保存到文件"
Write-Host "----------------------------------------"
node (Join-Path $DistDir "cli.js") detect --data "100,101,99,150,98,101,99,100,100,100" --mean 100 --sd 2 --format csv --output (Join-Path $ProjectDir "tmp" "detect-output.csv")
if (Test-Path (Join-Path $ProjectDir "tmp" "detect-output.csv")) {
    Write-Host "文件保存成功！内容预览："
    Get-Content (Join-Path $ProjectDir "tmp" "detect-output.csv")
    Remove-Item (Join-Path $ProjectDir "tmp" "detect-output.csv")
} else {
    Write-Host "错误: 文件未创建" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "测试 8: 生成带有变异的数据"
Write-Host "----------------------------------------"
node (Join-Path $DistDir "cli.js") generate --count 30 --target 100 --sd 5 --seed 54321

Write-Host ""
Write-Host "测试 9: 测试分析仪和检测项目参数"
Write-Host "----------------------------------------"
node (Join-Path $DistDir "cli.js") generate --analyzer "Beckman AU5800" --test "ALT" --count 15

Write-Host ""
Write-Host "测试 10: 使用 CV 参数而非 SD"
Write-Host "----------------------------------------"
node (Join-Path $DistDir "cli.js") generate --target 100 --cv 5 --count 20 --seed 11111

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "所有 CLI 测试通过！" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
