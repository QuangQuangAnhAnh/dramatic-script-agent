'use strict';

const path = require('path');
const fs = require('fs');
const { callLLM } = require('../../utils/llm');
const { saveJSON, loadJSON, getEpisodePath } = require('../../utils/workspace');
const { withRetry } = require('../../utils/retry');
const logger = require('../../utils/logger');

async function generateScript(state, episode, storyBible, characterAssets, systemPrompt) {
  const episodePath = getEpisodePath(state.workspacePath, episode.id);
  const outputPath = path.join(episodePath, 'script.json');

  // Resume support
  const existing = loadJSON(outputPath);
  if (existing) {
    logger.info(`Script for ${episode.id} already exists, skipping.`);
    return existing;
  }

  // Filter character assets to those in this episode
  const episodeCharacterIds = episode.characterIds || [];
  const episodeCharacters = characterAssets.filter((c) => episodeCharacterIds.includes(c.characterId));

  const characterBlock = episodeCharacters
    .map(
      (c) => `
CHARACTER: ${c.characterId} — ${c.name} (${c.role})
  Archetype: ${c.archetype}
  Voice tone: ${c.voiceProfile.tone}
  Vocal pace: ${c.voiceProfile.pace}
  Verbal mannerisms: ${c.voiceProfile.mannerisms.join(', ')}
  TTS style: ${c.voiceProfile.ttsStyleInstructions}
  Default posture: ${c.physicalBehavior.defaultPosture}
  Signature gesture: ${c.physicalBehavior.signatureGesture}
  Nervous mannerism: ${c.physicalBehavior.nervousMannerism}
  Episode role: ${(c.episodeSummary.find((e) => e.episodeId === episode.id) || {}).role || 'supporting'}
  Key action: ${(c.episodeSummary.find((e) => e.episodeId === episode.id) || {}).keyAction || ''}
`
    )
    .join('\n');

  const userPrompt = `Write a script for episode ${episode.episodeNumber} of "${storyBible.series.title}".

Series Logline: ${storyBible.series.logline}
Tone: ${storyBible.series.tone}
Setting: ${storyBible.series.setting}

Episode Details:
- ID: ${episode.id}
- Title: ${episode.title}
- Logline: ${episode.logline}
- Synopsis: ${episode.synopsis}
- Locations: ${episode.locations.join(', ')}

Character Identity Assets (use these to write authentic dialogue and action lines):
${characterBlock}

Requirements:
- 2-3 scenes
- 5-8 dialogue lines total
- ~30 seconds of content when read aloud
- Use exact character IDs (snake_case) for the "character" field
- lineId format: ${episode.id}-S{sceneNum}-L{lineNum}
- Return ONLY valid JSON`;

  logger.info(`Generating script for ${episode.id}: "${episode.title}"...`);

  const script = await withRetry(async () => {
    return callLLM(systemPrompt, userPrompt, true);
  }, 3, 2000);

  // Validate
  if (!script.episodeId) script.episodeId = episode.id;
  if (!Array.isArray(script.scenes) || script.scenes.length === 0) {
    throw new Error(`Script for ${episode.id} has no scenes`);
  }

  const totalLines = script.scenes.reduce((sum, s) => sum + (s.dialogue ? s.dialogue.length : 0), 0);
  if (totalLines < 3) {
    throw new Error(`Script for ${episode.id} has too few dialogue lines: ${totalLines}`);
  }

  saveJSON(outputPath, script);
  logger.success(`Script for ${episode.id} saved (${script.scenes.length} scenes, ${totalLines} lines)`);

  return script;
}

async function run(state, storyBible, characterAssets) {
  logger.setPhase('SCRIPTING');

  const promptPath = path.join(process.cwd(), 'prompts', 'script.md');
  const systemPrompt = fs.readFileSync(promptPath, 'utf8');

  const episodes = storyBible.episodes;
  logger.info(`Generating scripts for ${episodes.length} episodes...`);

  const scripts = [];
  for (let i = 0; i < episodes.length; i++) {
    const episode = episodes[i];
    process.stdout.write(`\r  Scripting episode ${i + 1}/${episodes.length}: ${episode.id}...`);
    const script = await generateScript(state, episode, storyBible, characterAssets, systemPrompt);
    scripts.push(script);
  }
  process.stdout.write('\n');

  logger.success(`All ${episodes.length} scripts generated.`);
  return scripts;
}

module.exports = { run };
