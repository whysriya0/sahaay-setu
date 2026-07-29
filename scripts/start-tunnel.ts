/**
 * scripts/start-tunnel.ts
 * Starts the Next.js backend/frontend server and exposes it via localtunnel,
 * printing the public URL for the judge.
 */

import { spawn } from 'child_process';

console.log('🚀 Starting Sahaay-Setu local server & public tunnel...');

// 1. Start Next.js development server
const devServer = spawn('npx', ['next', 'dev'], {
  shell: true,
  env: { ...process.env, PORT: '3000' }
});

devServer.stdout.on('data', (data) => {
  const output = data.toString();
  if (output.includes('Ready in') || output.includes('started server')) {
    console.log('✅ Local server is running on http://localhost:3000');
  }
});

devServer.stderr.on('data', (data) => {
  console.error(`[Server Error] ${data.toString().trim()}`);
});

// 2. Start localtunnel to expose port 3000
console.log('🔗 Exposing local port 3000 to the web via localtunnel...');
const tunnel = spawn('npx', ['localtunnel', '--port', '3000'], {
  shell: true
});

tunnel.stdout.on('data', (data) => {
  const output = data.toString().trim();
  if (output.includes('your url is:')) {
    console.log('\n============================================================');
    console.log(`🌐 Sahaay-Setu Public URL for Judge: ${output.replace('your url is:', '').trim()}`);
    console.log('============================================================\n');
  } else {
    console.log(`[Tunnel] ${output}`);
  }
});

tunnel.stderr.on('data', (data) => {
  console.error(`[Tunnel Error] ${data.toString().trim()}`);
});

process.on('SIGINT', () => {
  devServer.kill();
  tunnel.kill();
  process.exit(0);
});
