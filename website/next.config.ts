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
  try {
    const manifest = readFileSync(resolve(import.meta.dirname, '../Cargo.toml'), 'utf-8');
    return manifest.match(/\[workspace\.package\][^[]*?^version\s*=\s*"([^"]+)"/m)?.[1] ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  outputFileTracingRoot: import.meta.dirname,
  env: {
    NEXT_PUBLIC_VERSION: getVersion(),
    NEXT_PUBLIC_COMMIT: getGitHash(),
  },
};

export default nextConfig;
