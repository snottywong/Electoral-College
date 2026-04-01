import { createReadStream } from 'node:fs';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const INCLUDED_COMMITTEE_IDS = new Set([
  'C00703975',
  'C00762591',
  'C00828541',
  'C00867275',
  'C00580100',
]);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const dataDir = path.join(repoRoot, 'data');
const fecDir = path.join(dataDir, 'fec');
const electoralVotesPath = path.join(dataDir, 'electoral_votes_2024.csv');
const outputPath = path.join(repoRoot, 'src', 'data', 'campaignSpending2024.json');
const OPERATING_EXPENDITURES_DOWNLOAD_URL =
  'https://www.fec.gov/data/browse-data/?tab=spending';

function parseArgs(argv) {
  const parsed = {};

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    if (!token.startsWith('--')) {
      continue;
    }

    const key = token.slice(2);
    const value = argv[index + 1];

    if (!value || value.startsWith('--')) {
      parsed[key] = 'true';
      continue;
    }

    parsed[key] = value;
    index += 1;
  }

  return parsed;
}

function parseDelimitedLine(line, delimiter) {
  const values = [];
  let current = '';
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];

    if (char === '"') {
      const nextChar = line[index + 1];

      if (inQuotes && nextChar === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }

      continue;
    }

    if (char === delimiter && !inQuotes) {
      values.push(current);
      current = '';
      continue;
    }

    current += char;
  }

  values.push(current);
  return values.map((value) => value.trim());
}

function detectDelimiter(line) {
  const candidates = [',', '|', '\t', '\u001c'];
  const best = candidates
    .map((delimiter) => ({
      delimiter,
      count: [...line].filter((char) => char === delimiter).length,
    }))
    .sort((a, b) => b.count - a.count)[0];

  if (!best || best.count === 0) {
    throw new Error('Unable to detect the delimiter used in the FEC bulk file.');
  }

  return best.delimiter;
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function resolveRequiredFilePath(label, explicitPath, candidatePaths) {
  const pathToUse = explicitPath
    ? path.resolve(repoRoot, explicitPath)
    : (await Promise.all(candidatePaths.map(async (candidatePath) => ({
        candidatePath,
        exists: await fileExists(candidatePath),
      })))).find((candidate) => candidate.exists)?.candidatePath;

  if (!pathToUse) {
    throw new Error(
      `Missing ${label}. Download the official FEC bulk files from ${OPERATING_EXPENDITURES_DOWNLOAD_URL} and place them in ${path.relative(repoRoot, fecDir)}.`,
    );
  }

  if (path.extname(pathToUse).toLowerCase() === '.zip') {
    throw new Error(`Expected an extracted text or CSV file for ${label}, but found a ZIP archive: ${pathToUse}`);
  }

  return pathToUse;
}

async function resolveOptionalFilePath(explicitPath, candidatePaths) {
  if (explicitPath) {
    const resolvedPath = path.resolve(repoRoot, explicitPath);

    if (path.extname(resolvedPath).toLowerCase() === '.zip') {
      throw new Error(`Expected an extracted text or CSV file, but found a ZIP archive: ${resolvedPath}`);
    }

    return resolvedPath;
  }

  const match = (await Promise.all(candidatePaths.map(async (candidatePath) => ({
    candidatePath,
    exists: await fileExists(candidatePath),
  })))).find((candidate) => candidate.exists);

  if (!match) {
    return null;
  }

  if (path.extname(match.candidatePath).toLowerCase() === '.zip') {
    throw new Error(`Expected an extracted text or CSV file, but found a ZIP archive: ${match.candidatePath}`);
  }

  return match.candidatePath;
}

function normalizeHeader(columns) {
  return columns.map((column) => column.trim().toUpperCase());
}

function rowLooksLikeHeader(values, headerColumns) {
  const normalizedValues = normalizeHeader(values);

  return normalizedValues.every((value, index) => value === headerColumns[index]);
}

async function readHeaderColumns(headerPath) {
  const raw = await readFile(headerPath, 'utf8');
  const [firstLine = ''] = raw.split(/\r?\n/).filter((line) => line.trim().length > 0);

  if (!firstLine) {
    throw new Error(`Header file is empty: ${headerPath}`);
  }

  return normalizeHeader(parseDelimitedLine(firstLine, ','));
}

async function readJurisdictionPostals() {
  const raw = await readFile(electoralVotesPath, 'utf8');
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const header = parseDelimitedLine(lines[0], ',');
  const postalIndex = header.indexOf('postal');

  if (postalIndex === -1) {
    throw new Error('electoral_votes_2024.csv is missing the postal column.');
  }

  const postals = lines
    .slice(1)
    .map((line) => parseDelimitedLine(line, ',')[postalIndex]?.trim())
    .filter(Boolean)
    .sort();
  const uniquePostals = [...new Set(postals)];

  if (uniquePostals.length !== 51) {
    throw new Error(`electoral_votes_2024.csv must contain 51 unique jurisdictions; found ${uniquePostals.length}.`);
  }

  return uniquePostals;
}

async function loadCommitteeMaster(committeePath, committeeHeaderPath) {
  const committeeNames = new Map();

  if (!committeePath || !committeeHeaderPath) {
    return {
      committeeNames,
    };
  }

  const headerColumns = await readHeaderColumns(committeeHeaderPath);
  const cmteIdIndex = headerColumns.indexOf('CMTE_ID');
  const cmteNameIndex = headerColumns.indexOf('CMTE_NM');

  if (cmteIdIndex === -1 || cmteNameIndex === -1) {
    throw new Error('Committee Master header file must contain CMTE_ID and CMTE_NM.');
  }

  const stream = createReadStream(committeePath, { encoding: 'utf8' });
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  let delimiter = null;
  let lineNumber = 0;

  for await (const line of rl) {
    if (!line.trim()) {
      continue;
    }

    lineNumber += 1;

    if (!delimiter) {
      delimiter = detectDelimiter(line);
    }

    const values = parseDelimitedLine(line, delimiter);

    if (lineNumber === 1 && rowLooksLikeHeader(values, headerColumns)) {
      continue;
    }

    const cmteId = values[cmteIdIndex]?.trim();
    const cmteName = values[cmteNameIndex]?.trim() ?? '';

    if (!cmteId) {
      continue;
    }

    committeeNames.set(cmteId, cmteName);
  }

  return {
    committeeNames,
  };
}

function normalizeStateCode(value, allowedPostals) {
  const normalized = value.trim().toUpperCase();

  if (!normalized) {
    return null;
  }

  return allowedPostals.has(normalized) ? normalized : null;
}

async function processOperatingExpenditures({
  operatingPath,
  operatingHeaderPath,
  committeeNames,
  includedCommitteeIds,
  allowedPostals,
}) {
  const headerColumns = await readHeaderColumns(operatingHeaderPath);
  const cmteIdIndex = headerColumns.indexOf('CMTE_ID');
  const stateIndex = headerColumns.indexOf('STATE');
  const amountIndex = headerColumns.indexOf('TRANSACTION_AMT');

  if (cmteIdIndex === -1 || stateIndex === -1 || amountIndex === -1) {
    throw new Error('Operating expenditures header file must contain CMTE_ID, STATE, and TRANSACTION_AMT.');
  }

  const totals = new Map([...allowedPostals].map((postal) => [postal, 0]));
  const seenIncludedCommittees = new Set();
  let totalRows = 0;
  let matchedRows = 0;
  let missingStateRows = 0;
  let invalidStateRows = 0;
  let invalidAmountRows = 0;
  let delimiter = null;

  const stream = createReadStream(operatingPath, { encoding: 'utf8' });
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

  for await (const line of rl) {
    if (!line.trim()) {
      continue;
    }

    totalRows += 1;

    if (!delimiter) {
      delimiter = detectDelimiter(line);
    }

    const values = parseDelimitedLine(line, delimiter);

    if (totalRows === 1 && rowLooksLikeHeader(values, headerColumns)) {
      totalRows -= 1;
      continue;
    }

    const cmteId = values[cmteIdIndex]?.trim();

    if (!cmteId || !includedCommitteeIds.has(cmteId)) {
      continue;
    }

    seenIncludedCommittees.add(cmteId);

    const rawState = values[stateIndex] ?? '';
    const state = normalizeStateCode(rawState, allowedPostals);

    if (!rawState.trim()) {
      missingStateRows += 1;
      continue;
    }

    if (!state) {
      invalidStateRows += 1;
      continue;
    }

    const amount = Number(values[amountIndex] ?? '');

    if (!Number.isFinite(amount)) {
      invalidAmountRows += 1;
      continue;
    }

    totals.set(state, totals.get(state) + amount);
    matchedRows += 1;
  }

  const totalSpending = [...totals.values()].reduce((sum, value) => sum + value, 0);

  return {
    committeeNames,
    invalidAmountRows,
    invalidStateRows,
    matchedRows,
    missingStateRows,
    seenIncludedCommittees,
    totalRows,
    totalSpending,
    totals,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const operatingPath = await resolveRequiredFilePath('Operating expenditures data file', args.oppexp, [
    path.join(fecDir, 'oppexp24.txt'),
    path.join(fecDir, 'oppexp24.csv'),
  ]);
  const operatingHeaderPath = await resolveRequiredFilePath('Operating expenditures header file', args['oppexp-header'], [
    path.join(fecDir, 'oppexp_header_file.csv'),
  ]);
  const committeePath = await resolveOptionalFilePath(args.cm, [
    path.join(fecDir, 'cm24.txt'),
    path.join(fecDir, 'cm24.csv'),
  ]);
  const committeeHeaderPath = committeePath
    ? await resolveRequiredFilePath('Committee Master header file', args['cm-header'], [
        path.join(fecDir, 'cm_header_file.csv'),
      ])
    : null;

  const postals = await readJurisdictionPostals();
  const allowedPostals = new Set(postals);
  const committeeMaster = await loadCommitteeMaster(committeePath, committeeHeaderPath);
  const result = await processOperatingExpenditures({
    operatingPath,
    operatingHeaderPath,
    committeeNames: committeeMaster.committeeNames,
    includedCommitteeIds: INCLUDED_COMMITTEE_IDS,
    allowedPostals,
  });

  const ordered = Object.fromEntries(
    [...result.totals.entries()]
      .sort(([postalA], [postalB]) => postalA.localeCompare(postalB))
      .map(([postal, amount]) => [postal, Number(amount.toFixed(2))]),
  );

  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(ordered, null, 2)}\n`, 'utf8');

  console.log(`Processed ${result.totalRows.toLocaleString('en-US')} operating expenditure rows.`);
  console.log(`Matched ${result.matchedRows.toLocaleString('en-US')} rows for included committees.`);
  console.log(`Skipped ${result.missingStateRows.toLocaleString('en-US')} rows with missing state.`);
  console.log(`Skipped ${result.invalidStateRows.toLocaleString('en-US')} rows with non-state or unsupported codes.`);
  console.log(`Skipped ${result.invalidAmountRows.toLocaleString('en-US')} rows with invalid amounts.`);
  console.log(`Wrote ${path.relative(repoRoot, outputPath)} with ${postals.length} jurisdictions.`);
  console.log(`Total aggregated spending: $${result.totalSpending.toLocaleString('en-US')}`);

  const resolvedCommitteeNames = [...INCLUDED_COMMITTEE_IDS]
    .sort()
    .map((committeeId) => `${committeeId}${committeeMaster.committeeNames.get(committeeId) ? ` (${committeeMaster.committeeNames.get(committeeId)})` : ''}`);
  console.log(`Included committees: ${resolvedCommitteeNames.join(', ')}`);

  if (result.totalSpending <= 0) {
    console.warn('Warning: total aggregated spending is zero. Verify the bulk input files and committee filter.');
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`process:spending failed: ${message}`);
  process.exit(1);
});
