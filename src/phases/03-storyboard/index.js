'use strict';

const path = require('path');
const fs = require('fs');
const { callLLM } = require('../../utils/llm');
const { saveJSON, loadJSON, getEpisodePath } = require('../../utils/workspace');
const { withRetry } = require('../../utils/retry');
const logger = require('../../utils/logger');

async function generateStoryboard(state, episode, storyBible, characterAssets, systemPrompt) {
  const episodePath = getEpisodePath(state.workspacePath, episode.id);
  const outputPath = path.join(episodePath, 'storyboard.json');

  // Resume support
  const existing = loadJSON(outputPath);
  if (existing) {
    logger.info(`Storyboard for ${episode.id} already exists, skipping.`);
    return existing;
  }

  // Load script for this episode
  const scriptPath = path.join(episodePath, 'script.json');
  const script = loadJSON(scriptPath);
  if (!script) {
    throw new Error(`Script not found for ${episode.id} at ${scriptPath}`);
  }

  // Collect all dialogue lines for reference
  const allLines = [];
  for (const scene of script.scenes) {
    if (scene.dialogue) {
      for (const line of scene.dialogue) {
        allLines.push(line);
      }
    }
  }

  // Filter character assets to those in this episode
  const episodeCharacterIds = episode.characterIds || [];
  const episodeCharacters = characterAssets.filter((c) => episodeCharacterIds.includes(c.characterId));

  // Build locked character reference block
  const characterReferenceBlock = episodeCharacters
    .map(
      (c) => `
CHARACTER LOCK: ${c.characterId} — ${c.name}
  AI Generation Prompt (inject verbatim into every shot this character appears in):
    "${c.aiGenerationPrompt}"
  Costume (default): ${c.costume.default.top}, ${c.costume.default.bottom}, ${c.costume.default.shoes}
  Accessories: ${(c.costume.default.accessories || []).join(', ')}
  Recurring props: ${(c.costume.props || []).join(', ')}
  Default posture: ${c.physicalBehavior.defaultPosture}
  Signature gesture: ${c.physicalBehavior.signatureGesture}
  Physical states:
    default: ${c.physicalStateVariants.default}
    stressed: ${c.physicalStateVariants.stressed}
    happy: ${c.physicalStateVariants.happy}
    angry: ${c.physicalStateVariants.angry}
  Episode role: ${(c.episodeSummary.find((e) => e.episodeId === episode.id) || {}).role || 'supporting'}
`
    )
    .join('\n');

  const userPrompt = `Create a complete storyboard for episode ${episode.episodeNumber} of "${storyBible.series.title}".

Episode ID: ${episode.id}
Episode Title: ${episode.title}
Logline: ${episode.logline}
Locations: ${episode.locations.join(', ')}

=== LOCKED CHARACTER REFERENCES ===
(These aiGenerationPrompt values MUST be pasted verbatim into characterPromptInsert for every shot each character appears in — this is what ensures visual consistency across all frames)
${characterReferenceBlock}

=== FULL SCRIPT ===
${JSON.stringify(script, null, 2)}

=== ALL DIALOGUE LINES (must ALL appear in shots) ===
${allLines.map((l) => `- ${l.lineId}: [${l.character}] "${l.line}" (emotion: ${l.emotion})`).join('\n')}

Requirements:
- EXACTLY 10 shots (SH01 through SH10)
- estimatedDuration values MUST sum to EXACTLY 30
- No two consecutive shots with the same shotSize
- imagePrompt MUST start with the full image style prefix
- videoPrompt MUST start with the full video style prefix
- Every dialogue line above must appear in exactly one shot
- characterContinuity.characterPromptInsert must be populated for every character in every shot they appear in
- Shot IDs: ${episode.id}-SH01 through ${episode.id}-SH10
- Return ONLY valid JSON`;

  logger.info(`Generating storyboard for ${episode.id}: "${episode.title}"...`);

  // Expanded storyboard schema is large — needs more tokens
  const storyboard = await withRetry(async () => {
    return callLLM(systemPrompt, userPrompt, true, 16000);
  }, 3, 2000);

  // Validate
  if (!storyboard.episodeId) storyboard.episodeId = episode.id;
  if (!Array.isArray(storyboard.shots) || storyboard.shots.length !== 10) {
    throw new Error(
      `Storyboard for ${episode.id} must have exactly 10 shots, got ${storyboard.shots ? storyboard.shots.length : 0}`
    );
  }

  const totalDuration = storyboard.shots.reduce((sum, s) => sum + (s.estimatedDuration || 0), 0);
  if (totalDuration !== 30) {
    logger.warn(
      `Storyboard duration mismatch for ${episode.id}: ${totalDuration}s (expected 30s). Adjusting last shot...`
    );
    const diff = 30 - totalDuration;
    storyboard.shots[storyboard.shots.length - 1].estimatedDuration += diff;
  }

  // Validate all shots have sequenceOrder
  storyboard.shots.forEach((shot, i) => {
    if (!shot.sequenceOrder) shot.sequenceOrder = i + 1;
  });

  saveJSON(outputPath, storyboard);
  logger.success(`Storyboard for ${episode.id} saved (${storyboard.shots.length} shots, ${totalDuration}s)`);

  return storyboard;
}

async function run(state, storyBible, characterAssets) {
  logger.setPhase('STORYBOARD');

  const promptPath = path.join(process.cwd(), 'prompts', 'storyboard.md');
  const systemPrompt = fs.readFileSync(promptPath, 'utf8');

  const episodes = storyBible.episodes;
  logger.info(`Generating storyboards for ${episodes.length} episodes...`);

  const storyboards = [];
  for (let i = 0; i < episodes.length; i++) {
    const episode = episodes[i];
    process.stdout.write(`\r  Storyboarding episode ${i + 1}/${episodes.length}: ${episode.id}...`);
    const storyboard = await generateStoryboard(state, episode, storyBible, characterAssets, systemPrompt);
    storyboards.push(storyboard);
  }
  process.stdout.write('\n');

  logger.success(`All ${episodes.length} storyboards generated.`);
  return storyboards;
}

module.exports = { run };
