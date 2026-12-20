// Writes public/_headers from the single security-policy config.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderHeadersFile } from '../config/security-policy.mjs';

const target = join(process.cwd(), 'public/_headers');
writeFileSync(target, renderHeadersFile(), 'utf8');
console.log('Generated public/_headers from config/security-policy.mjs');
