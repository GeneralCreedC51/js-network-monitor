#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runChecks } from './checks.js';
import { renderHtml, renderTable, toJsonReport } from './report.js';

export function parseArgs(argv) {
  const options = { config: 'targets.json', json: null, html: null, help: false };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];

    switch (argument) {
      case '--config':
        options.config = argv[++index] ?? options.config;
        break;
      case '--json':
        options.json = argv[++index] ?? 'report.json';
        break;
      case '--html':
        options.html = argv[++index] ?? 'report.html';
        break;
      case '--help':
      case '-h':
        options.help = true;
        break;
      default:
        throw new Error(`Unknown argument: ${argument}`);
    }
  }

  return options;
}

export function usage() {
  return `Usage: node src/cli.js [options]

Options:
  --config <path>   Target configuration file (default: targets.json)
  --json <path>     Write a JSON report to this path
  --html <path>     Write an HTML report to this path
  -h, --help        Show this help

Examples:
  node src/cli.js
  node src/cli.js --config targets.json --json report.json --html report.html
`;
}

export async function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);

  if (options.help) {
    console.log(usage());
    return 0;
  }

  const configPath = resolve(options.config);
  const config = JSON.parse(await readFile(configPath, 'utf8'));
  const targets = config.targets;

  if (!Array.isArray(targets) || targets.length === 0) {
    throw new Error(`No targets found in ${configPath}`);
  }

  const results = await runChecks(targets);
  console.log(renderTable(results));

  if (options.json) {
    await writeFile(options.json, toJsonReport(results), 'utf8');
    console.log(`\nJSON report written to ${options.json}`);
  }

  if (options.html) {
    await writeFile(options.html, renderHtml(results), 'utf8');
    console.log(`HTML report written to ${options.html}`);
  }

  return results.every((result) => result.ok) ? 0 : 1;
}

const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (invokedDirectly) {
  main()
    .then((exitCode) => {
      process.exitCode = exitCode;
    })
    .catch((error) => {
      console.error(`Error: ${error.message}`);
      process.exitCode = 2;
    });
}
