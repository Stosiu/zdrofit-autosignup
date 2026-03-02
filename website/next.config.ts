import type { NextConfig } from 'next';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function getGitHash(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf-8' }).trim();
  } catch {
    return 'unknown';
  }
}

function getVersion(): string {
  for (const rel of ['../package.json', '../../package.json']) {
    try {
      const pkg = JSON.parse(readFileSync(resolve(import.meta.dirname, rel), 'utf-8'));
      if (pkg.version) return pkg.version;
    } catch {}
  }
  return '0.0.0';
}

const nextConfig: NextConfig = {
  output: 'export',
  outputFileTracingRoot: import.meta.dirname,
  env: {
    NEXT_PUBLIC_VERSION: getVersion(),
    NEXT_PUBLIC_COMMIT: getGitHash(),
  },
};

export default nextConfig;
