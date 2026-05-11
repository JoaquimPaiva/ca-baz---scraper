import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const here = dirname(new URL(import.meta.url).pathname);
const projectRootEnv = resolve(here, '../../../../.env');
const localEnv = resolve(process.cwd(), '.env');

function applyEnvFile(filePath) {
  if (!existsSync(filePath)) return false;

  const content = readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const eq = line.indexOf('=');
    if (eq <= 0) continue;

    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();

    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    // Explicit override: project .env should win over stale exported shell vars.
    process.env[key] = value;
  }

  return true;
}

// Priority: project root .env, then cwd .env (if running from another context).
applyEnvFile(projectRootEnv);
if (localEnv !== projectRootEnv) applyEnvFile(localEnv);
