#!/usr/bin/env node

/**
 * Start script for Laboratory QC Simulator
 * This script starts the Express server
 */

const { spawn } = require('child_process');
const { resolve, join } = require('path');
const { existsSync } = require('fs');

/**
 * Check if dist/server.js exists
 */
function checkServerFile() {
  const serverPath = resolve(__dirname, '..', 'dist', 'server.js');
  if (!existsSync(serverPath)) {
    console.error('Error: dist/server.js not found');
    console.error('Please run `npm run build` first');
    process.exit(1);
  }
  return serverPath;
}

/**
 * Start the server
 */
function startServer() {
  const serverPath = checkServerFile();
  console.log(`Starting server from ${serverPath}`);

  const nodePath = process.execPath;

  const child = spawn(nodePath, [serverPath], {
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'production' },
  });

  child.on('close', (code) => {
    if (code !== 0) {
      console.error(`Server exited with code ${code}`);
      process.exit(1);
    }
  });

  child.on('error', (error) => {
    console.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  });

  // Handle exit signals
  process.on('SIGTERM', () => {
    console.log('\nReceived SIGTERM, shutting down...');
    child.kill('SIGTERM');
    process.exit(0);
  });

  process.on('SIGINT', () => {
    console.log('\nReceived SIGINT, shutting down...');
    child.kill('SIGINT');
    process.exit(0);
  });
}

// Start the server
startServer();
