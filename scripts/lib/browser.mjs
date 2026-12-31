import fs from 'node:fs';
import { chromium } from 'playwright-core';

/**
 * Cross-platform browser resolution:
 * 1. Explicit executable path via CHROME_PATH / PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
 * 2. Explicit channel via PLAYWRIGHT_CHANNEL (e.g. msedge, chrome)
 * 3. Platform default (Edge on Windows, bundled Chromium on macOS/Linux)
 */
export function resolveBrowserLaunchOptions() {
  const env = process.env;
  const execCandidates = [
    env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || '',
    env.CHROME_PATH || '',
  ].filter(Boolean);
  const executablePath = execCandidates.find((p) => fs.existsSync(p));
  if (executablePath) return { executablePath };

  if (env.PLAYWRIGHT_CHANNEL) return { channel: env.PLAYWRIGHT_CHANNEL };
  if (process.platform === 'win32') return { channel: 'msedge' };
  return {};
}

export function launchBrowser(extra = {}) {
  return chromium.launch({ headless: true, ...resolveBrowserLaunchOptions(), ...extra });
}
