'use strict';

const path = require('path');
const fs = require('fs');
const { callLLM } = require('../../utils/llm');
const { saveJSON, loadJSON, getEpisodePath } = require('../../utils/workspace');
const { withRetry } = require('../../utils/retry');
const logger = require('../../utils/logger');

// Build the locked character reference block from character assets
function buildCharacterRefBlock(episode, characterAssets) {
  const episodeCharacterIds = episode.characterIds || [];
  const episodeCharacters = characterAssets.filter((c) => episodeCharacterIds.includes(c.characterId));
  return episodeCharacters
    .map(
      (c) => `
CHARACTER LOCK: ${c.characterId} — ${c.name}
  AI Generation Prompt (inject verbatim into characterPromptInsert for every shot):
    "${c.aiGenerationPrompt}"
  Costume: ${c.costume.default.top}, ${c.costume.default.bottom}
  Accessories: ${(c.costume.default.accessories || []).join(', ')}
  Props: ${(c.costume.props || []).join(', ')}
  Default posture: ${c.physicalBehavior.defaultPosture}
  Signature gesture: ${c.physicalBehavior.signatureGesture}
  Physical states — default: ${c.physicalStateVariants.default} | stressed: ${c.physicalStateVariants.stressed}
  Episode role: ${(c.episodeSummary.find((e) => e.episodeId === episode.id) || {}).role || 'supporting'}
`
    )
    .join('\n');
}

// Generate one batch of 5 shots (shotStart..shotStart+4)
async function generateShotBatch(episode, batchNum, shotStart, shotEnd, allLines, script, storyBible, characterRefBlock, systemPrompt) {
  const shotIds = Array.from({ length: shotEnd - shotStart + 1 }, (_, i) => {
    const n = shotStart + i;
    return `${episode.id}-SH${String(n).padStart(2, '0')}`;
  });

  // Distribute dialogue lines to this batch roughly by scene position
  const batchLabel = batchNum === 1 ? 'first half' : 'second half';
  const totalShots = 10;
  const durationPerBatch = 15; // 15 seconds per batch of 5 shots

  const userPrompt = `Create the ${batchLabel} storyboard (shots ${shotStart}-${shotEnd}) for episode ${episode.episodeNumber} of "${storyBible.series.title}".

Episode ID: ${episode.id}
Episode Title: ${episode.title}
Logline: ${episode.logline}
Locations: ${episode.locations.join(', ')}

=== LOCKED CHARACTER REFERENCES ===
(Paste each character's AI Generation Prompt verbatim into characterPromptInsert for every shot they appear in)
${characterRefBlock}

=== FULL SCRIPT (for context) ===
${JSON.stringify(script, null, 2)}

=== ALL DIALOGUE LINES ===
${allLines.map((l) => `- ${l.lineId}: [${l.character}] "${l.line}" (emotion: ${l.emotion})`).join('\n')}

=== BATCH INSTRUCTIONS ===
- Generate EXACTLY ${shotEnd - shotStart + 1} shots: ${shotIds.join(', ')}
- sequenceOrder values: ${Array.from({ length: shotEnd - shotStart + 1 }, (_, i) => shotStart + i).join(', ')}
- estimatedDuration values MUST sum to EXACTLY ${durationPerBatch} seconds
- ${batchNum === 1 ? 'Cover scenes from the BEGINNING of the episode (roughly the first half of the script)' : 'Cover scenes from the SECOND HALF of the episode, including the final emotional beat'}
- ${batchNum === 1 ? 'Distribute roughly the first half of dialogue lines across these shots' : 'Distribute the remaining dialogue lines, ensuring ALL unassigned lines appear in this batch'}
- No two consecutive shots may have the same shotSize
- Return ONLY a valid JSON array of ${shotEnd - shotStart + 1} shot objects (not wrapped in an outer object)
- Each shot object must follow the full schema exactly

Shot schema for each object in the array:
{
  "shotId": "string",
  "sequenceOrder": number,
  "sceneNumber": number,
  "visualFrame": { "composition": "string", "subjectPlacement": "string", "depth": "string", "keyVisualElements": { "characters": [], "props": [], "environment": "string" } },
  "cameraSpec": { "shotSize": "string", "angle": "string", "movement": "string", "lens": "string", "stabilization": "string" },
  "action": { "physicalActions": [], "blocking": "string", "characterInteractions": "string" },
  "characterContinuity": [ { "characterId": "string", "costumeRef": "string", "props": [], "physicalState": "string", "characterPromptInsert": "string (verbatim from character lock above)" } ],
  "audio": { "dialogue": [], "voiceOver": null, "sfx": [], "musicCue": "string or null" },
  "timing": { "estimatedDuration": number, "beatTiming": "string" },
  "emotionAndIntent": { "emotionalTone": "string", "narrativePurpose": "string" },
  "lightingAndStyle": { "lightingType": "string", "timeOfDay": "string", "colorGrading": "string" },
  "environmentSetting": { "location": "string", "interior": true, "timeOfDay": "string", "atmosphere": "string" },
  "transition": { "cutType": "string", "toShotId": "string or null", "transitionNote": "string or null" },
  "continuityNotes": { "propsPosition": "string", "characterPosition": "string", "sceneCoherence": "string" },
  "aiGeneration": { "imagePrompt": "string (MUST start with: modern office environment, cinematic lighting, shallow depth of field, Sony A7 footage style, photorealistic, 8K quality)", "videoPrompt": "string (MUST start with: cinematic office drama, smooth camera movement, professional lighting, shallow depth of field, realistic)", "styleKeywords": [], "characterLockRefs": [], "seed": null, "consistencyNote": "string" },
  "postProduction": { "editingIntent": "string", "vfxNotes": "string or null", "colorGradingDirection": "string" }
}

VERIFY: all estimatedDuration values in this batch sum to exactly ${durationPerBatch}.`;

  const shots = await withRetry(async () => {
    return callLLM(systemPrompt, userPrompt, true, 16000);
  }, 3, 2000);

  if (!Array.isArray(shots)) {
    throw new Error(`Storyboard batch ${batchNum} for ${episode.id}: expected array, got ${typeof shots}`);
  }
  if (shots.length !== shotEnd - shotStart + 1) {
    throw new Error(`Storyboard batch ${batchNum} for ${episode.id}: expected ${shotEnd - shotStart + 1} shots, got ${shots.length}`);
  }

  return shots;
}

async function generateStoryboard(state, episode, storyBible, characterAssets, systemPrompt) {
  const episodePath = getEpisodePath(state.workspacePath, episode.id);
  const outputPath = path.join(episodePath, 'storyboard.json');

  // Resume support
  const existing = loadJSON(outputPath);
  if (existing) {
    logger.info(`Storyboard for ${episode.id} already exists, skipping.`);
    return existing;
  }

  // Load script
  const scriptPath = path.join(episodePath, 'script.json');
  const script = loadJSON(scriptPath);
  if (!script) throw new Error(`Script not found for ${episode.id} at ${scriptPath}`);

  // Collect all dialogue lines
  const allLines = [];
  for (const scene of script.scenes) {
    if (scene.dialogue) allLines.push(...scene.dialogue);
  }

  const characterRefBlock = buildCharacterRefBlock(episode, characterAssets);

  logger.info(`Generating storyboard for ${episode.id}: "${episode.title}" (2 batches)...`);

  // Batch 1: shots 1-5
  logger.info(`  Batch 1/2 (SH01-SH05)...`);
  const batch1 = await generateShotBatch(episode, 1, 1, 5, allLines, script, storyBible, characterRefBlock, systemPrompt);

  // Batch 2: shots 6-10
  logger.info(`  Batch 2/2 (SH06-SH10)...`);
  const batch2 = await generateShotBatch(episode, 2, 6, 10, allLines, script, storyBible, characterRefBlock, systemPrompt);

  // Merge
  const allShots = [...batch1, ...batch2];

  // Ensure correct sequenceOrder
  allShots.forEach((shot, i) => { shot.sequenceOrder = i + 1; });

  // Validate and fix total duration
  const totalDuration = allShots.reduce((sum, s) => sum + (s.estimatedDuration || 0), 0);
  if (totalDuration !== 30) {
    logger.warn(`Storyboard duration mismatch for ${episode.id}: ${totalDuration}s. Adjusting last shot...`);
    allShots[allShots.length - 1].estimatedDuration += 30 - totalDuration;
  }

  const storyboard = {
    episodeId: episode.id,
    title: episode.title,
    shots: allShots,
  };

  saveJSON(outputPath, storyboard);
  logger.success(`Storyboard for ${episode.id} saved (${allShots.length} shots, ${totalDuration}s)`);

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
