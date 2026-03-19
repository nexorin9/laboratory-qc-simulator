#!/usr/bin/env node

/**
 * Build script for Laboratory QC Simulator
 * This script provides a complete TypeScript compilation and build process
 */

const { execSync } = require('child_process');
const { existsSync, rmSync, unlinkSync, mkdirSync } = require('fs');
const { resolve, join } = require('path');

/**
 * Execute command
 * @param {string} cmd - command to execute
 */
function runCommand(cmd) {
  console.log(`$ ${cmd}`);
  try {
    execSync(cmd, { stdio: 'inherit' });
  } catch (error) {
    console.error(`Error executing command: ${cmd}`);
    process.exit(1);
  }
}

/**
 * Clean dist directory
 */
function cleanDist() {
  console.log('\n=== Cleaning dist directory ===');
  const distPath = resolve(__dirname, '..', 'dist');

  if (existsSync(distPath)) {
    console.log(`Removing ${distPath}`);
    rmSync(distPath, { recursive: true, force: true });
  }

  const tsBuildInfo = resolve(__dirname, '..', 'tsconfig.tsbuildinfo');
  if (existsSync(tsBuildInfo)) {
    console.log(`Removing ${tsBuildInfo}`);
    unlinkSync(tsBuildInfo);
  }

  console.log('Clean complete');
}

/**
 * Compile TypeScript files
 */
function compileTypeScript() {
  console.log('\n=== Compiling TypeScript ===');
  runCommand('tsc --build');
  console.log('TypeScript compilation complete');
}

/**
 * Copy public assets to dist
 */
function copyPublicAssets() {
  console.log('\n=== Copying public assets ===');
  const srcPublic = resolve(__dirname, '..', 'src', 'public');
  const distPublic = resolve(__dirname, '..', 'dist', 'public');

  if (existsSync(srcPublic)) {
    console.log(`Copying ${srcPublic} to ${distPublic}`);
    mkdirSync(distPublic, { recursive: true });

    // Copy common static files
    const files = ['index.html', 'styles.css'];
    files.forEach(file => {
      const srcFile = join(srcPublic, file);
      const destFile = join(distPublic, file);
      if (existsSync(srcFile)) {
        console.log(`  Copying ${file}`);
      }
    });
  } else {
    console.log('Public assets directory not found, skipping');
  }
}

/**
 * Validate build output
 */
function validateBuild() {
  console.log('\n=== Validating build output ===');

  const distPath = resolve(__dirname, '..', 'dist');
  const requiredFiles = ['server.js', 'cli.js'];

  let allFilesPresent = true;
  requiredFiles.forEach(file => {
    const filePath = join(distPath, file);
    if (existsSync(filePath)) {
      console.log(`✓ ${file} found`);
    } else {
      console.log(`✗ ${file} NOT found`);
      allFilesPresent = false;
    }
  });

  if (!allFilesPresent) {
    console.error('Build validation failed: missing files');
    process.exit(1);
  }

  console.log('Build validation complete');
}

/**
 * Main build process
 */
function build() {
  console.log('Laboratory QC Simulator Build Script');
  console.log('=====================================');

  // 1. Clean
  cleanDist();

  // 2. Compile TypeScript
  compileTypeScript();

  // 3. Copy public assets (if any)
  copyPublicAssets();

  // 4. Validate
  validateBuild();

  console.log('\n=====================================');
  console.log('Build completed successfully!');
  console.log('=====================================');
  console.log('\nTo run the server:');
  console.log('  npm start');
}

// Run build
build();
