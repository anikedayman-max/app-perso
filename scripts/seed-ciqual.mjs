#!/usr/bin/env node
// Convertit la table Ciqual (Anses) en SQL d'insertion dans nutrition_foods.
// Aucune dépendance : le fichier Excel téléchargé sur ciqual.anses.fr est
// d'abord enregistré en CSV (Excel, Numbers ou LibreOffice : "Enregistrer
// sous… CSV"). Séparateur ; , ou tabulation, UTF-8 ou Windows-1252, virgule
// décimale française : tout est détecté.
//
// Usage :
//   node scripts/seed-ciqual.mjs <ciqual.csv> --owner <OWNER_USER_ID> [--out seed.sql]
//   psql "$SUPABASE_DB_URL" -f seed.sql      (ou coller dans le SQL editor)
//
// Rejouable : on conflict (user_id, source, source_ref) les valeurs sont mises
// à jour (nouvelle version de Ciqual) et is_favorite est conservé.
// Source à citer dans l'app : "Anses, table de composition nutritionnelle Ciqual".

import { readFileSync, writeFileSync } from 'node:fs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CHUNK = 500;

// Colonnes Ciqual (en-têtes français), reconnues après normalisation
// (minuscules, sans accents, espaces simples). Première regex qui correspond.
const COLUMNS = {
  code: [/^alim_code$/],
  name: [/^alim_nom_fr$/],
  category: [/^alim_ssgrp_nom_fr$/, /^alim_grp_nom_fr$/],
  kcal: [/^energie, reglement ue n° 1169\/2011 \(kcal\/100 ?g\)$/, /^energie.*1169.*kcal/, /^energie.*kcal/],
  protein_g: [/^proteines, n x facteur de jones/, /^proteines, n x 6[.,]25/, /^proteines/],
  carbs_g: [/^glucides \(g\/100 ?g\)$/, /^glucides/],
  fat_g: [/^lipides \(g\/100 ?g\)$/, /^lipides/],
  sugar_g: [/^sucres \(g\/100 ?g\)$/, /^sucres/],
  fiber_g: [/^fibres alimentaires/],
  salt_g: [/^sel chlorure de sodium/],
};
const REQUIRED = ['code', 'name', 'kcal'];

// Bornes des contraintes de la table (migration nutrition).
const MAX = { kcal: 900, protein_g: 100, carbs_g: 100, fat_g: 100, sugar_g: 100, fiber_g: 100, salt_g: 100 };

function fail(message) {
  console.error(`seed-ciqual : ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { input: null, owner: process.env.OWNER_USER_ID ?? null, out: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--owner') args.owner = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '-h' || a === '--help') {
      console.log('Usage : node scripts/seed-ciqual.mjs <ciqual.csv> --owner <uuid> [--out seed.sql]');
      process.exit(0);
    } else if (!args.input) args.input = a;
    else fail(`argument inattendu : ${a}`);
  }
  if (!args.input) fail('fichier CSV manquant (voir --help)');
  if (!args.owner || !UUID_RE.test(args.owner)) fail('--owner <uuid> requis (ou variable OWNER_USER_ID)');
  return args;
}

/** UTF-8 si valide, sinon Windows-1252 (export CSV "classique" d'Excel). */
function decode(buffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

function detectDelimiter(text) {
  const end = text.search(/\r?\n/);
  const firstLine = end === -1 ? text : text.slice(0, end);
  const counts = [';', ',', '\t'].map((d) => [d, firstLine.split(d).length - 1]);
  counts.sort((a, b) => b[1] - a[1]);
  if (counts[0][1] === 0) fail("séparateur introuvable sur la ligne d'en-tête");
  return counts[0][0];
}

/** CSV RFC 4180 : guillemets, guillemets doublés, retours à la ligne dans un champ. */
function parseCsv(text, delimiter) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

function normalizeHeader(h) {
  return h
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function mapColumns(header) {
  const normalized = header.map(normalizeHeader);
  const index = {};
  for (const [key, patterns] of Object.entries(COLUMNS)) {
    for (const re of patterns) {
      const i = normalized.findIndex((h) => re.test(h));
      if (i !== -1) {
        index[key] = i;
        break;
      }
    }
  }
  const missing = REQUIRED.filter((k) => index[k] === undefined);
  if (missing.length > 0) {
    fail(
      `colonnes introuvables : ${missing.join(', ')}.\nEn-têtes lus :\n  ${header.join('\n  ')}\n` +
        'Le fichier attendu est la table Ciqual en français (alim_code, alim_nom_fr, Energie … kcal/100 g).',
    );
  }
  return index;
}

/**
 * Valeur Ciqual -> nombre ou null.
 *   "12,5" -> 12.5 · "traces" -> 0 · "< 0,5" -> 0 (négligeable) · "-" ou "" -> null (inconnu)
 */
function parseValue(raw) {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === '' || v === '-') return null;
  if (v === 'traces' || v.startsWith('<')) return 0;
  const n = Number(v.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function sqlText(s) {
  return s === null || s === undefined || s === '' ? 'null' : `'${String(s).replace(/'/g, "''")}'`;
}

function sqlNumber(n, decimals) {
  return n === null ? 'null' : String(Number(n.toFixed(decimals)));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const text = decode(readFileSync(args.input)).replace(/^﻿/, '');
  const rows = parseCsv(text, detectDelimiter(text));
  if (rows.length < 2) fail('fichier vide');
  const [header, ...data] = rows;
  const col = mapColumns(header);

  const foods = [];
  const skipped = { noKcal: 0, outOfRange: 0, duplicate: 0 };
  const seen = new Set();
  for (const r of data) {
    const code = (r[col.code] ?? '').trim();
    const name = (r[col.name] ?? '').trim().slice(0, 200);
    if (!code || !name) continue;
    if (seen.has(code)) {
      skipped.duplicate++;
      continue;
    }
    seen.add(code);

    const values = {};
    for (const key of Object.keys(MAX)) values[key] = col[key] === undefined ? null : parseValue(r[col[key]]);
    if (values.kcal === null) {
      skipped.noKcal++;
      continue;
    }
    if (Object.entries(values).some(([k, v]) => v !== null && (v < 0 || v > MAX[k]))) {
      skipped.outOfRange++;
      continue;
    }
    const category = col.category === undefined ? null : (r[col.category] ?? '').trim().slice(0, 120) || null;
    foods.push({ code: code.slice(0, 32), name, category, ...values });
  }
  if (foods.length === 0) fail('aucun aliment exploitable dans le fichier');

  const owner = sqlText(args.owner);
  const lines = [
    `-- Généré par scripts/seed-ciqual.mjs depuis ${args.input.split(/[\\/]/).pop()}`,
    `-- ${foods.length} aliments. Source : Anses, table de composition nutritionnelle Ciqual.`,
    'begin;',
  ];
  for (let i = 0; i < foods.length; i += CHUNK) {
    const values = foods
      .slice(i, i + CHUNK)
      .map(
        (f) =>
          `(${owner}, 'ciqual', ${sqlText(f.code)}, ${sqlText(f.name)}, ${sqlText(f.category)}, ` +
          `${sqlNumber(f.kcal, 1)}, ${sqlNumber(f.protein_g, 1)}, ${sqlNumber(f.carbs_g, 1)}, ` +
          `${sqlNumber(f.fat_g, 1)}, ${sqlNumber(f.fiber_g, 1)}, ${sqlNumber(f.sugar_g, 1)}, ${sqlNumber(f.salt_g, 2)})`,
      )
      .join(',\n');
    lines.push(
      'insert into public.nutrition_foods',
      '  (user_id, source, source_ref, name, category, kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, salt_g)',
      `values\n${values}`,
      'on conflict (user_id, source, source_ref) do update set',
      '  name = excluded.name, category = excluded.category, kcal = excluded.kcal,',
      '  protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, fat_g = excluded.fat_g,',
      '  fiber_g = excluded.fiber_g, sugar_g = excluded.sugar_g, salt_g = excluded.salt_g;',
    );
  }
  lines.push('commit;', '');
  const sql = lines.join('\n');

  if (args.out) writeFileSync(args.out, sql);
  else process.stdout.write(sql);

  const missingOptional = Object.keys(COLUMNS).filter((k) => col[k] === undefined);
  console.error(
    `seed-ciqual : ${foods.length} aliments` +
      (args.out ? ` -> ${args.out}` : '') +
      ` (ignorés : ${skipped.noKcal} sans kcal, ${skipped.outOfRange} hors bornes, ${skipped.duplicate} doublons)` +
      (missingOptional.length ? `\n  colonnes absentes, laissées à null : ${missingOptional.join(', ')}` : ''),
  );
}

main();
