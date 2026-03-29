'use strict';

const fs = require('fs');
const path = require('path');

// Manual .env loading — no dotenv dependency
function loadEnv() {
  const envPath = path.join(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, 'utf8');
  const lines = content.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    // Skip comments and empty lines
    if (!trimmed || trimmed.startsWith('#')) continue;

    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();

    // Strip surrounding quotes if present
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    // Only set if not already defined
    if (key && !process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnv();

const { run } = require('./pipeline/runner');
const logger = require('./utils/logger');

function printUsage() {
  console.log(`
Office Drama Pipeline
=====================

Usage:
  node src/index.js "Your office drama idea"
  node src/index.js --resume workspace/run-xxx

Examples:
  node src/index.js "A startup where the intern discovers the CEO has been faking credentials"
  node src/index.js --resume workspace/run_2024-01-15_14-30-00_startup-intern

Environment variables required:
  OPENROUTER_API_KEY   - OpenRouter API key
  OPENROUTER_MODEL     - Model to use (default: anthropic/claude-sonnet-4-5)
  FAL_KEY              - Fal.ai API key
  OPENAI_API_KEY       - OpenAI API key (for TTS)
`);
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    printUsage();
    process.exit(0);
  }

  // Validate required environment variables
  const required = ['OPENROUTER_API_KEY', 'FAL_KEY', 'OPENAI_API_KEY'];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    logger.error(`Missing required environment variables: ${missing.join(', ')}`);
    logger.error('Copy .env.example to .env and fill in your API keys.');
    process.exit(1);
  }

  let idea;
  let options = {};

  if (args[0] === '--resume') {
    if (!args[1]) {
      logger.error('--resume requires a workspace path argument');
      printUsage();
      process.exit(1);
    }
    const resumePath = path.resolve(args[1]);
    if (!fs.existsSync(resumePath)) {
      logger.error(`Resume path does not exist: ${resumePath}`);
      process.exit(1);
    }
    options.resume = resumePath;
    idea = null; // Will be loaded from state
    logger.info(`Resuming from: ${resumePath}`);
  } else {
    idea = args.join(' ');
    if (idea.length < 5) {
      logger.error('Please provide a meaningful idea (at least 5 characters)');
      process.exit(1);
    }
    logger.info(`Idea: "${idea}"`);
  }

  try {
    await run(idea, options);
  } catch (err) {
    logger.error(`Pipeline failed: ${err.message}`);
    if (process.env.DEBUG) {
      console.error(err.stack);
    }
    process.exit(1);
  }
}

main();
