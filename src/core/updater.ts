import { execFile } from 'node:child_process';
import { rename, unlink, chmod, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createWriteStream } from 'node:fs';

const MANIFEST_URL = 'https://cdn.stosiu.dev/zdrofit-autosignup/latest.json';
const CHECK_TIMEOUT_MS = 3000;

interface VersionManifest {
  version: string;
  downloads: Record<string, string>;
}

export interface UpdateInfo {
  version: string;
  assetUrl: string;
  isZip: boolean;
}

export interface UpdateCheckResult {
  available: boolean;
  current: string;
  latest?: string;
  info?: UpdateInfo;
  error?: string;
}

export const RELEASES_PAGE = 'https://zdrofit.stosiu.dev';

export function isNewerVersion(current: string, latest: string): boolean {
  const parse = (v: string) => v.replace(/^v/, '').split('.').map(Number);
  const [cMajor, cMinor, cPatch] = parse(current);
  const [lMajor, lMinor, lPatch] = parse(latest);
  if (lMajor !== cMajor) return lMajor > cMajor;
  if (lMinor !== cMinor) return lMinor > cMinor;
  return lPatch > cPatch;
}

export async function checkForUpdate(currentVersion: string): Promise<UpdateCheckResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);

  try {
    const res = await fetch(MANIFEST_URL, {
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`CDN returned ${res.status}`);
    }

    const manifest = (await res.json()) as VersionManifest;
    const latest = manifest.version;

    if (!isNewerVersion(currentVersion, latest)) {
      return { available: false, current: currentVersion, latest };
    }

    const assetUrl = manifest.downloads[process.platform];
    if (!assetUrl) return { available: false, current: currentVersion, latest };

    const isZip = assetUrl.endsWith('.zip');
    return { available: true, current: currentVersion, latest, info: { version: latest, assetUrl, isZip } };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { available: false, current: currentVersion, error: msg };
  } finally {
    clearTimeout(timeout);
  }
}

async function downloadToFile(url: string, dest: string): Promise<void> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'zdrofit-autosignup' },
  });
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status}`);

  const nodeStream = Readable.fromWeb(res.body as import('stream/web').ReadableStream);
  await pipeline(nodeStream, createWriteStream(dest));
}

function unzipFile(zipPath: string, outDir: string): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile('unzip', ['-o', zipPath, '-d', outDir], (err) => {
      if (err) reject(new Error(`unzip failed: ${err.message}`));
      else resolve();
    });
  });
}

async function replaceBinaryUnix(newBinaryPath: string, currentPath: string): Promise<void> {
  const oldPath = currentPath + '.old';
  try { await unlink(oldPath); } catch {}
  await rename(currentPath, oldPath);
  await rename(newBinaryPath, currentPath);
  await chmod(currentPath, 0o755);
  try { await unlink(oldPath); } catch {}
}

async function replaceBinaryWindows(newBinaryPath: string, currentPath: string): Promise<void> {
  const oldPath = currentPath.replace(/\.exe$/i, '.old.exe');
  try { await unlink(oldPath); } catch {}
  await rename(currentPath, oldPath);
  await rename(newBinaryPath, currentPath);
  // .old.exe cleaned up on next run
}

export async function cleanupOldBinary(): Promise<void> {
  if (process.platform !== 'win32') return;
  const oldPath = process.execPath.replace(/\.exe$/i, '.old.exe');
  try { await unlink(oldPath); } catch {}
}

export async function applyUpdate(info: UpdateInfo): Promise<void> {
  const currentPath = process.execPath;
  const tmpDir = await mkdtemp(join(tmpdir(), 'zdrofit-update-'));

  try {
    if (info.isZip) {
      const zipPath = join(tmpDir, 'update.zip');
      await downloadToFile(info.assetUrl, zipPath);
      await unzipFile(zipPath, tmpDir);
      const extractedBinary = join(tmpDir, 'zdrofit-mac');
      await replaceBinaryUnix(extractedBinary, currentPath);
    } else {
      const newBinary = join(tmpDir, 'zdrofit-update.exe');
      await downloadToFile(info.assetUrl, newBinary);
      if (process.platform === 'win32') {
        await replaceBinaryWindows(newBinary, currentPath);
      } else {
        await replaceBinaryUnix(newBinary, currentPath);
      }
    }
  } finally {
    try { await rm(tmpDir, { recursive: true }); } catch {}
  }
}
