'use strict';

const path = require('path');
const fs = require('fs');
const { callLLM } = require('../../utils/llm');
const { saveJSON, loadJSON } = require('../../utils/workspace');
const { withRetry } = require('../../utils/retry');
const logger = require('../../utils/logger');

async function run(state) {
  logger.setPhase('DEVELOPMENT');

  const outputPath = path.join(state.workspacePath, 'story-bible.json');

  // Check if already exists (resume support)
  const existing = loadJSON(outputPath);
  if (existing) {
    logger.info('story-bible.json already exists, skipping generation.');
    return existing;
  }

  // Load system prompt
  const promptPath = path.join(process.cwd(), 'prompts', 'story-bible.md');
  const systemPrompt = fs.readFileSync(promptPath, 'utf8');

  const userPrompt = `Generate a complete story bible for the following office drama series idea:

"${state.idea}"

Remember:
- Exactly 3-4 main characters with archetypes from the allowed list
- Exactly 10 episodes (EP01 through EP10) with escalating drama arc
- Return ONLY valid JSON`;

  logger.info('Calling LLM to generate story bible...');

  const storyBible = await withRetry(async () => {
    return callLLM(systemPrompt, userPrompt, true);
  }, 3, 2000);

  // Validate
  if (!storyBible.series) throw new Error('Story bible missing "series" field');
  if (!Array.isArray(storyBible.characters) || storyBible.characters.length < 3) {
    throw new Error('Story bible must have at least 3 characters');
  }
  if (!Array.isArray(storyBible.episodes) || storyBible.episodes.length !== 10) {
    throw new Error(`Story bible must have exactly 10 episodes, got ${storyBible.episodes ? storyBible.episodes.length : 0}`);
  }

  saveJSON(outputPath, storyBible);
  logger.success(`Story bible saved to ${outputPath}`);
  logger.info(`Series: "${storyBible.series.title}"`);
  logger.info(`Characters: ${storyBible.characters.map((c) => c.name).join(', ')}`);
  logger.info(`Episodes: ${storyBible.episodes.length}`);

  return storyBible;
}

module.exports = { run };
