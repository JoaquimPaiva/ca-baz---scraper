import './env.js';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pool } from './db.js';

const sqlDir = resolve(new URL('..', import.meta.url).pathname, 'sql');
const files = (await readdir(sqlDir))
  .filter((f) => f.endsWith('.sql'))
  .sort((a, b) => a.localeCompare(b));

let executed = 0;

for (const file of files) {
  const path = resolve(sqlDir, file);
  const sql = await readFile(path, 'utf8');
  const statements = sql
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const statement of statements) {
    try {
      await pool.query(statement);
      executed += 1;
    } catch (error) {
      const ignorable = new Set(['ER_DUP_FIELDNAME', 'ER_DUP_KEYNAME', 'ER_CANT_DROP_FIELD_OR_KEY']);
      if (!ignorable.has(error.code)) {
        throw error;
      }
      console.log(`[migrate] skip ${error.code} on ${file}`);
    }
  }
}

console.log(`Migrações aplicadas (${executed} statements executados).`);
await pool.end();
