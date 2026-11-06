#!/usr/bin/env node
// Scanne un dossier (sources, .env locaux ou bundle de build) à la recherche
// de secrets qui ne doivent jamais atteindre le front (CLAUDE.md §6).
// Usage : node scripts/check-secrets.mjs <dossier> [<dossier>...]
// Code de sortie 1 si une fuite est détectée.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const SKIP_DIRS = new Set(['node_modules', '.wrangler', '.git']);
const BINARY_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.pdf', '.zip']);

const PATTERNS = [
  { name: 'Clé secrète Supabase', re: /sb_secret_[A-Za-z0-9_-]{10,}/g },
  { name: 'Clé API Anthropic', re: /sk-ant-[A-Za-z0-9_-]{10,}/g },
  { name: 'Refresh token Google', re: /\b1\/\/0[A-Za-z0-9_-]{30,}/g },
  { name: "Jeton de l'agent courses", re: /agt_[a-f0-9]{32,}/g },
  { name: 'Clé privée PEM', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { name: 'Variable secrète exposée via VITE_', re: /VITE_[A-Z_]*(SECRET|SERVICE_ROLE|ANTHROPIC|PRIVATE)[A-Z_]*/g },
];

// Les anciennes clés Supabase sont des JWT : on décode le payload pour
// distinguer anon (autorisée) de service_role (interdite).
const JWT_RE = /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g;

function jwtRole(token) {
  try {
    const payload = token.split('.')[1];
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')).role;
  } catch {
    return undefined;
  }
}

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const path = join(dir, entry);
    const st = statSync(path);
    if (st.isDirectory()) yield* walk(path);
    else if (!BINARY_EXT.has(extname(entry).toLowerCase())) yield path;
  }
}

const roots = process.argv.slice(2);
if (roots.length === 0) {
  console.error('Usage : node scripts/check-secrets.mjs <dossier>');
  process.exit(2);
}

const findings = [];
for (const root of roots) {
  for (const file of walk(root)) {
    const text = readFileSync(file, 'utf8');
    for (const { name, re } of PATTERNS) {
      for (const m of text.matchAll(re)) findings.push({ file, name, sample: m[0].slice(0, 16) });
    }
    for (const m of text.matchAll(JWT_RE)) {
      if (jwtRole(m[0]) === 'service_role') {
        findings.push({ file, name: 'JWT service_role Supabase', sample: m[0].slice(0, 16) });
      }
    }
  }
}

if (findings.length > 0) {
  console.error('\n✖ Secret(s) détecté(s) -- commit/build bloqué :\n');
  for (const f of findings) console.error(`  ${f.file}  ${f.name}  (${f.sample}…)`);
  console.error('\nVoir CLAUDE.md §6. Révoquer la clé si elle a déjà été poussée.\n');
  process.exit(1);
}
console.log(`✔ Aucun secret détecté dans : ${roots.join(', ')}`);
