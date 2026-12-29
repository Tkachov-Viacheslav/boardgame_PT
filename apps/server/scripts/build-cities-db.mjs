/**
 * Скрипт для збірки повної світової бази міст українською з GeoNames:
 *   - cities500.zip (усі населені пункти світу з населенням 500+)
 *   - UA.zip (усі населені пункти України, включно з селами)
 *   - alternateNamesV2.zip (українські назви isolanguage=uk та альтернативні назви)
 *
 * Запуск (потребує інтернету та ~500 МБ тимчасового місця):
 *   node apps/server/scripts/build-cities-db.mjs
 *
 * Результат записується в apps/server/data/cities/cities-uk.tsv.gz
 */

import { createReadStream, createWriteStream, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(SCRIPT_DIR, '../data/cities');
const TMP_DIR = path.resolve(SCRIPT_DIR, '../.tmp-geonames');

const GEONAMES_BASE = 'https://download.geonames.org/export/dump';
const FILES = ['cities500.zip', 'UA.zip', 'alternateNamesV2.zip'];
const UK_LETTER_RE = /[а-яіїєґ]/i;
const RU_LETTER_RE = /[ыэъё]/i;
const JUNK_NAME_RE = /(мікрорайон|квартал|відділення|\(3 отд\.\))/i;
const LATIN_HOMOGLYPHS = {
  a: 'а', A: 'А', c: 'с', C: 'С', e: 'е', E: 'Е', i: 'і', I: 'І',
  o: 'о', O: 'О', p: 'р', P: 'Р', x: 'х', X: 'Х', 'ï': 'ї', 'Ï': 'Ї',
  y: 'у', k: 'к', K: 'К', m: 'м', M: 'М', t: 'т', T: 'Т', h: 'н', H: 'Н',
};

function sanitizeUkCityName(raw) {
  let s = raw
    .normalize('NFC')
    .replace(/[\u0300-\u036f\u00AD\u200B-\u200D\uFEFF]/g, '')
    .replace(/[‘’`ʼ]/g, "'")
    .trim();
  if (/[а-яіїєґ]/i.test(s) && /[a-zA-ZïÏ]/.test(s)) {
    s = s.replace(/[a-zA-ZïÏ]/g, (ch) => LATIN_HOMOGLYPHS[ch] ?? ch);
  }
  return s;
}

async function downloadFile(url, destPath) {
  console.log(`Завантаження ${url}...`);
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(`Не вдалося завантажити ${url}: HTTP ${response.status}`);
  }
  const writer = createWriteStream(destPath);
  for await (const chunk of response.body) {
    writer.write(chunk);
  }
  writer.end();
  await new Promise((resolve, reject) => {
    writer.on('finish', resolve);
    writer.on('error', reject);
  });
}

function unzip(zipPath, targetDir) {
  if (process.platform === 'win32') {
    execFileSync('powershell', [
      '-NoProfile',
      '-Command',
      `Expand-Archive -Path '${zipPath}' -DestinationPath '${targetDir}' -Force`,
    ]);
  } else {
    execFileSync('unzip', ['-o', zipPath, '-d', targetDir]);
  }
}

async function parsePlacesFile(filePath, places, onlyPopulatedClass) {
  const rl = readline.createInterface({
    input: createReadStream(filePath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });
  for await (const line of rl) {
    if (!line) continue;
    const cols = line.split('\t');
    const geonameId = cols[0];
    const featureClass = cols[6];
    const featureCode = cols[7];
    const countryCode = cols[8];
    const population = Number.parseInt(cols[14] || '0', 10) || 0;
    if (!geonameId || !countryCode) continue;
    if (onlyPopulatedClass && featureClass !== 'P') continue;
    if (featureCode === 'PPLX') continue;
    const existing = places.get(geonameId);
    if (!existing || population > existing.population) {
      places.set(geonameId, {
        id: `gn-${geonameId}`,
        geonameId,
        countryCode,
        population,
        preferredUk: null,
        aliases: new Set(),
      });
    }
  }
}

async function main() {
  mkdirSync(TMP_DIR, { recursive: true });
  mkdirSync(OUT_DIR, { recursive: true });

  for (const file of FILES) {
    const zipPath = path.join(TMP_DIR, file);
    await downloadFile(`${GEONAMES_BASE}/${file}`, zipPath);
    unzip(zipPath, TMP_DIR);
  }

  const places = new Map();
  await parsePlacesFile(path.join(TMP_DIR, 'cities500.txt'), places, false);
  await parsePlacesFile(path.join(TMP_DIR, 'UA.txt'), places, true);
  console.log(`Зібрано ${places.size} населених пунктів. Читаємо українські назви потоково...`);

  const altRl = readline.createInterface({
    input: createReadStream(path.join(TMP_DIR, 'alternateNamesV2.txt'), { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });
  for await (const line of altRl) {
    if (!line) continue;
    const cols = line.split('\t');
    if (cols[2] !== 'uk') continue;
    const geonameId = cols[1];
    const name = sanitizeUkCityName(cols[3] || '');
    const isPreferred = cols[4] === '1';
    if (!geonameId || !name || !UK_LETTER_RE.test(name) || RU_LETTER_RE.test(name) || JUNK_NAME_RE.test(name)) {
      continue;
    }
    const place = places.get(geonameId);
    if (!place) continue;
    if (isPreferred || !place.preferredUk) {
      if (place.preferredUk && place.preferredUk !== name) {
        place.aliases.add(place.preferredUk);
      }
      place.preferredUk = name;
    } else if (place.preferredUk !== name) {
      place.aliases.add(name);
    }
  }

  const rows = ['# nameUk\tcountryCode\tpopulation\taliases'];
  for (const place of places.values()) {
    if (!place.preferredUk) continue;
    const aliases = Array.from(place.aliases).slice(0, 6).join('|');
    const row = aliases
      ? `${place.preferredUk}\t${place.countryCode}\t${place.population}\t${aliases}`
      : `${place.preferredUk}\t${place.countryCode}\t${place.population}`;
    rows.push(row);
  }

  const outPath = path.join(OUT_DIR, 'cities-uk.tsv.gz');
  writeFileSync(outPath, gzipSync(Buffer.from(rows.join('\n'), 'utf8'), { level: 9 }));
  console.log(`Готово! Записано ${rows.length - 1} українських назв у ${outPath}`);

  rmSync(TMP_DIR, { recursive: true, force: true });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
