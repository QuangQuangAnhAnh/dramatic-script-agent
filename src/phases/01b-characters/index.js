'use strict';

const path = require('path');
const fs = require('fs');
const { callLLM } = require('../../utils/llm');
const { saveJSON, loadJSON } = require('../../utils/workspace');
const { withRetry } = require('../../utils/retry');
const logger = require('../../utils/logger');

async function run(state, storyBible) {
  logger.setPhase('CHARACTERS');

  const outputPath = path.join(state.workspacePath, 'characters.json');

  // Resume support
  const existing = loadJSON(outputPath);
  if (existing) {
    logger.info('characters.json already exists, skipping.');
    return existing;
  }

  const promptPath = path.join(process.cwd(), 'prompts', 'characters.md');
  const systemPrompt = fs.readFileSync(promptPath, 'utf8');

  // Build episode summary per character from the story bible
  const episodeSummaryByCharacter = {};
  for (const episode of storyBible.episodes) {
    for (const charId of (episode.characterIds || [])) {
      if (!episodeSummaryByCharacter[charId]) episodeSummaryByCharacter[charId] = [];
      episodeSummaryByCharacter[charId].push({
        episodeId: episode.id,
        title: episode.title,
        logline: episode.logline,
        synopsis: episode.synopsis,
      });
    }
  }

  const userPrompt = `Generate character identity assets for every character in this story bible.

Series: "${storyBible.series.title}"
Setting: ${storyBible.series.setting}
Tone: ${storyBible.series.tone}

Characters to process:
${storyBible.characters
  .map(
    (c) => `
---
ID: ${c.id}
Name: ${c.name}
Role: ${c.role}
Archetype: ${c.archetype}
Personality: ${c.personality}
Appearance (seed): ${c.appearance}
Voice Style (seed): ${c.voiceStyle}
Logline: ${c.logline}
Episode appearances: ${(episodeSummaryByCharacter[c.id] || []).map((e) => `${e.episodeId} ("${e.title}") — ${e.logline}`).join('; ')}
`
  )
  .join('\n')}

For each character:
- Expand the seed appearance into a fully locked visual identity
- The aiGenerationPrompt must be detailed enough that ANY image AI produces the same person
- episodeSummary must cover all episodes they appear in (use the episode list above)
- Return ONLY valid JSON array, one object per character`;

  logger.info(`Generating character assets for ${storyBible.characters.length} characters...`);

  // Character assets are verbose — 4 chars × full identity schema needs more tokens
  const characters = await withRetry(async () => {
    return callLLM(systemPrompt, userPrompt, true, 16000);
  }, 3, 2000);

  // Validate — must be array with at least the same number of characters as story bible
  if (!Array.isArray(characters)) {
    throw new Error('Character phase: LLM did not return an array');
  }
  if (characters.length < storyBible.characters.length) {
    throw new Error(
      `Character phase: expected ${storyBible.characters.length} characters, got ${characters.length}`
    );
  }

  // Validate each has required fields
  for (const c of characters) {
    if (!c.characterId) throw new Error(`Character asset missing characterId`);
    if (!c.aiGenerationPrompt) throw new Error(`Character ${c.characterId} missing aiGenerationPrompt`);
    if (!c.voiceProfile) throw new Error(`Character ${c.characterId} missing voiceProfile`);
    if (!c.identity) throw new Error(`Character ${c.characterId} missing identity`);
  }

  saveJSON(outputPath, characters);
  logger.success(`Character assets saved: ${characters.map((c) => c.characterId).join(', ')}`);

  return characters;
}

module.exports = { run };
