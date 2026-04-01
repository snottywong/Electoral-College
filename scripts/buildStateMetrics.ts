import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeMetrics } from '../src/lib/metrics';
import type { ComputedStateMetric, StateMetricRecord } from '../src/types';

type CsvRow = Record<string, string>;

interface ElectoralVotesRow {
  stateName: string;
  postal: string;
  fips2: string;
  electoralVotes: number;
}

interface PopulationRow {
  stateName: string;
  postal: string;
  fips2: string;
  population: number;
  populationYear: number;
  populationSourceLabel: string;
}

interface CampaignEventsRow {
  stateName: string;
  postal: string;
  fips2: string;
  eventsCount: number;
  eventsSourceLabel: string;
}

const EXPECTED_JURISDICTION_COUNT = 51;
const SPENDING_SOURCE_LABEL =
  'FEC bulk operating expenditures aggregation by state (Forms 3, 3P, and 3X)';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const dataDir = path.join(repoRoot, 'data');
const spendingInputPath = path.join(repoRoot, 'src', 'data', 'campaignSpending2024.json');
const outputPath = path.join(repoRoot, 'src', 'data', 'stateMetrics.json');

function parseCsvLine(line: string) {
  const values: string[] = [];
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

    if (char === ',' && !inQuotes) {
      values.push(current);
      current = '';
      continue;
    }

    current += char;
  }

  values.push(current);
  return values.map((value) => value.trim());
}

function parseCsv(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    throw new Error('CSV file is empty.');
  }

  const headers = parseCsvLine(lines[0]);

  return lines.slice(1).map((line, rowIndex) => {
    const values = parseCsvLine(line);

    if (values.length !== headers.length) {
      throw new Error(
        `CSV row ${rowIndex + 2} has ${values.length} columns, expected ${headers.length}.`,
      );
    }

    return Object.fromEntries(headers.map((header, index) => [header, values[index]]));
  });
}

async function readCsv(filePath: string) {
  const raw = await readFile(filePath, 'utf8');
  return parseCsv(raw);
}

function normalizeFips(value: string, fileLabel: string, stateName: string) {
  const trimmed = value.trim();

  if (!/^\d{1,2}$/.test(trimmed)) {
    throw new Error(`Invalid fips2 "${value}" in ${fileLabel} for ${stateName}.`);
  }

  return trimmed.padStart(2, '0');
}

function parseRequiredNumber(
  value: string,
  fieldName: string,
  fileLabel: string,
  stateName: string,
  options?: { integer?: boolean; min?: number },
) {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    throw new Error(`Missing ${fieldName} in ${fileLabel} for ${stateName}.`);
  }

  const parsed = Number(trimmed);

  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid ${fieldName} "${value}" in ${fileLabel} for ${stateName}.`);
  }

  if (options?.integer && !Number.isInteger(parsed)) {
    throw new Error(`Expected ${fieldName} to be an integer in ${fileLabel} for ${stateName}.`);
  }

  if (options?.min !== undefined && parsed < options.min) {
    throw new Error(`Expected ${fieldName} >= ${options.min} in ${fileLabel} for ${stateName}.`);
  }

  return parsed;
}

function normalizeString(value: string, fieldName: string, fileLabel: string, stateName: string) {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    throw new Error(`Missing ${fieldName} in ${fileLabel} for ${stateName}.`);
  }

  return trimmed;
}

function parseElectoralVotesRow(row: CsvRow): ElectoralVotesRow {
  const stateName = normalizeString(row.stateName ?? '', 'stateName', 'electoral_votes_2024.csv', 'row');

  return {
    stateName,
    postal: normalizeString(row.postal ?? '', 'postal', 'electoral_votes_2024.csv', stateName),
    fips2: normalizeFips(row.fips2 ?? '', 'electoral_votes_2024.csv', stateName),
    electoralVotes: parseRequiredNumber(
      row.electoralVotes ?? '',
      'electoralVotes',
      'electoral_votes_2024.csv',
      stateName,
      { integer: true, min: 1 },
    ),
  };
}

function parsePopulationRow(row: CsvRow): PopulationRow {
  const stateName = normalizeString(row.stateName ?? '', 'stateName', 'population.csv', 'row');

  return {
    stateName,
    postal: normalizeString(row.postal ?? '', 'postal', 'population.csv', stateName),
    fips2: normalizeFips(row.fips2 ?? '', 'population.csv', stateName),
    population: parseRequiredNumber(row.population ?? '', 'population', 'population.csv', stateName, {
      integer: true,
      min: 1,
    }),
    populationYear: parseRequiredNumber(
      row.populationYear ?? '',
      'populationYear',
      'population.csv',
      stateName,
      { integer: true, min: 1 },
    ),
    populationSourceLabel: normalizeString(
      row.populationSourceLabel ?? '',
      'populationSourceLabel',
      'population.csv',
      stateName,
    ),
  };
}

function parseCampaignEventsRow(row: CsvRow): CampaignEventsRow {
  const stateName = normalizeString(row.stateName ?? '', 'stateName', 'campaign_events_2024.csv', 'row');

  return {
    stateName,
    postal: normalizeString(row.postal ?? '', 'postal', 'campaign_events_2024.csv', stateName),
    fips2: normalizeFips(row.fips2 ?? '', 'campaign_events_2024.csv', stateName),
    eventsCount: parseRequiredNumber(
      row.eventsCount ?? '',
      'eventsCount',
      'campaign_events_2024.csv',
      stateName,
      { integer: true, min: 0 },
    ),
    eventsSourceLabel: normalizeString(
      row.eventsSourceLabel ?? '',
      'eventsSourceLabel',
      'campaign_events_2024.csv',
      stateName,
    ),
  };
}

function assertExactStateCount<T extends { fips2: string }>(rows: T[], fileLabel: string) {
  const uniqueFips = new Set(rows.map((row) => row.fips2));

  if (uniqueFips.size !== EXPECTED_JURISDICTION_COUNT) {
    throw new Error(
      `${fileLabel} must contain exactly ${EXPECTED_JURISDICTION_COUNT} jurisdictions (50 states plus Washington, DC); found ${uniqueFips.size}.`,
    );
  }
}

function buildMap<T extends { fips2: string }>(rows: T[], fileLabel: string) {
  const map = new Map<string, T>();

  for (const row of rows) {
    if (map.has(row.fips2)) {
      throw new Error(`Duplicate fips2 ${row.fips2} found in ${fileLabel}.`);
    }

    map.set(row.fips2, row);
  }

  return map;
}

function assertMatchingIdentity(
  expected: { stateName: string; postal: string; fips2: string },
  actual: { stateName: string; postal: string; fips2: string },
  fileLabel: string,
) {
  if (expected.postal !== actual.postal || expected.stateName !== actual.stateName) {
    throw new Error(
      `Mismatched state identity for fips2 ${expected.fips2} between electoral_votes_2024.csv and ${fileLabel}.`,
    );
  }
}

async function readCampaignSpendingByPostal() {
  const raw = await readFile(spendingInputPath, 'utf8');
  const parsed = JSON.parse(raw) as unknown;

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('campaignSpending2024.json must be a JSON object keyed by postal code.');
  }

  const spendingMap = new Map<string, number>();

  for (const [postal, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (!/^[A-Z]{2}$/.test(postal)) {
      throw new Error(`Invalid postal code "${postal}" in campaignSpending2024.json.`);
    }

    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new Error(`Invalid spending total for ${postal} in campaignSpending2024.json.`);
    }

    spendingMap.set(postal, value);
  }

  return spendingMap;
}

function validateSpendingCoverage(
  electoralVotesRows: ElectoralVotesRow[],
  spendingByPostal: Map<string, number>,
) {
  const expectedPostals = new Set(electoralVotesRows.map((row) => row.postal));

  if (spendingByPostal.size !== expectedPostals.size) {
    throw new Error(
      `campaignSpending2024.json must contain exactly ${expectedPostals.size} postal codes; found ${spendingByPostal.size}.`,
    );
  }

  for (const postal of expectedPostals) {
    if (!spendingByPostal.has(postal)) {
      throw new Error(`Missing spending total for ${postal} in campaignSpending2024.json.`);
    }
  }

  for (const postal of spendingByPostal.keys()) {
    if (!expectedPostals.has(postal)) {
      throw new Error(`Unexpected postal code ${postal} in campaignSpending2024.json.`);
    }
  }
}

function buildJoinedDataset(
  electoralVotes: Map<string, ElectoralVotesRow>,
  population: Map<string, PopulationRow>,
  events: Map<string, CampaignEventsRow>,
  spendingByPostal: Map<string, number>,
) {
  const joined: StateMetricRecord[] = [];

  for (const [fips2, evRow] of electoralVotes) {
    const populationRow = population.get(fips2);
    const eventsRow = events.get(fips2);
    const spendingUSD = spendingByPostal.get(evRow.postal);

    if (!populationRow) {
      throw new Error(`Missing population row for ${evRow.stateName} (${fips2}).`);
    }

    if (!eventsRow) {
      throw new Error(`Missing campaign events row for ${evRow.stateName} (${fips2}).`);
    }

    if (spendingUSD === undefined) {
      throw new Error(`Missing spending total for ${evRow.postal} in campaignSpending2024.json.`);
    }

    assertMatchingIdentity(evRow, populationRow, 'population.csv');
    assertMatchingIdentity(evRow, eventsRow, 'campaign_events_2024.csv');

    joined.push({
      fips: evRow.fips2,
      abbreviation: evRow.postal,
      name: evRow.stateName,
      electoralVotes: evRow.electoralVotes,
      population: populationRow.population,
      populationYear: populationRow.populationYear,
      populationSourceLabel: populationRow.populationSourceLabel,
      eventsCount: eventsRow.eventsCount,
      eventsSourceLabel: eventsRow.eventsSourceLabel,
      spendingUSD,
      spendingSourceLabel: SPENDING_SOURCE_LABEL,
    });
  }

  if (joined.length !== EXPECTED_JURISDICTION_COUNT) {
    throw new Error(
      `Joined dataset must contain ${EXPECTED_JURISDICTION_COUNT} jurisdictions; found ${joined.length}.`,
    );
  }

  return joined;
}

function validateRanks(states: ComputedStateMetric[]) {
  const ranks = states.map((state) => state.rank).sort((a, b) => a - b);

  if (ranks.length !== EXPECTED_JURISDICTION_COUNT) {
    throw new Error(`Expected ${EXPECTED_JURISDICTION_COUNT} ranked jurisdictions; found ${ranks.length}.`);
  }

  for (let index = 0; index < ranks.length; index += 1) {
    if (ranks[index] !== index + 1) {
      throw new Error(`Ranks must be a complete sequence from 1 through ${EXPECTED_JURISDICTION_COUNT}.`);
    }
  }
}

async function main() {
  const electoralVotesRows = (await readCsv(path.join(dataDir, 'electoral_votes_2024.csv'))).map(
    parseElectoralVotesRow,
  );
  const populationRows = (await readCsv(path.join(dataDir, 'population.csv'))).map(parsePopulationRow);
  const eventsRows = (await readCsv(path.join(dataDir, 'campaign_events_2024.csv'))).map(
    parseCampaignEventsRow,
  );
  const spendingByPostal = await readCampaignSpendingByPostal();

  assertExactStateCount(electoralVotesRows, 'electoral_votes_2024.csv');
  assertExactStateCount(populationRows, 'population.csv');
  assertExactStateCount(eventsRows, 'campaign_events_2024.csv');
  validateSpendingCoverage(electoralVotesRows, spendingByPostal);

  const electoralVotesMap = buildMap(electoralVotesRows, 'electoral_votes_2024.csv');
  const populationMap = buildMap(populationRows, 'population.csv');
  const eventsMap = buildMap(eventsRows, 'campaign_events_2024.csv');

  const joined = buildJoinedDataset(electoralVotesMap, populationMap, eventsMap, spendingByPostal);
  const computed = computeMetrics(joined).sort((a, b) => a.abbreviation.localeCompare(b.abbreviation));

  validateRanks(computed);

  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(computed, null, 2)}\n`, 'utf8');

  console.log(`Generated ${path.relative(repoRoot, outputPath)} with ${computed.length} jurisdictions.`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`build:data failed: ${message}`);
  process.exit(1);
});
