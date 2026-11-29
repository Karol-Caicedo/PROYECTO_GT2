import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const apiUrl = process.env.API_URL ?? 'http://localhost:3000/api';
const target = resolve(projectRoot, 'src/environments/environment.ts');

const content = `// Archivo generado por scripts/generate-env.mjs. No editar a mano.
export const environment = {
  production: false,
  apiUrl: ${JSON.stringify(apiUrl)},
} as const;
`;

mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, content, 'utf8');
console.log(`environment.ts generado con apiUrl=${apiUrl}`);
