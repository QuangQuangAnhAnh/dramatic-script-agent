'use strict';

// Load .env
const fs = require('fs');
const path = require('path');
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const [k, ...rest] = line.split('=');
    if (k && rest.length) process.env[k.trim()] = rest.join('=').trim();
  }
}

const { loadJSON, saveJSON } = require('./src/utils/workspace');
const { callLLM } = require('./src/utils/llm');
const { withRetry } = require('./src/utils/retry');
const logger = require('./src/utils/logger');

const WORKSPACE = path.join(__dirname, 'workspace', 'run_2026-03-28_18-31-54_a-new-intern-accidentally');
const STORY_BIBLE_PATH = path.join(WORKSPACE, 'story-bible.json');
const CHARACTERS_OUT = path.join(WORKSPACE, 'characters_NEW.json');
const STORYBOARD_OUT = path.join(WORKSPACE, 'EP01', 'storyboard_NEW.json');

async function main() {
  const storyBible = loadJSON(STORY_BIBLE_PATH);
  if (!storyBible) throw new Error('story-bible.json not found');

  // ── Phase 1.5: Character Assets ──────────────────────────────────────────
  console.log('\n' + '='.repeat(60));
  console.log('PHASE 1.5 — CHARACTER ASSETS');
  console.log('='.repeat(60));

  const charPrompt = fs.readFileSync(path.join(__dirname, 'prompts', 'characters.md'), 'utf8');

  // Build episode summary by character
  const episodeSummaryByCharacter = {};
  for (const ep of storyBible.episodes) {
    for (const cId of (ep.characterIds || [])) {
      if (!episodeSummaryByCharacter[cId]) episodeSummaryByCharacter[cId] = [];
      episodeSummaryByCharacter[cId].push({ episodeId: ep.id, title: ep.title, logline: ep.logline });
    }
  }

  const charUserPrompt = `Generate character identity assets for every character in this story bible.

Series: "${storyBible.series.title}"
Setting: ${storyBible.series.setting}
Tone: ${storyBible.series.tone}

Characters to process:
${storyBible.characters.map((c) => `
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
`).join('\n')}

Return ONLY valid JSON array, one object per character`;

  console.log('Generating character assets...');
  const characterAssets = await withRetry(() => callLLM(charPrompt, charUserPrompt, true, 16000), 3, 2000);
  saveJSON(CHARACTERS_OUT, characterAssets);
  console.log(`✓ Saved to: ${CHARACTERS_OUT}`);

  // ── Phase 3: Storyboard for EP01 (new schema) ────────────────────────────
  console.log('\n' + '='.repeat(60));
  console.log('PHASE 3 — STORYBOARD (EP01, new schema)');
  console.log('='.repeat(60));

  const episode = storyBible.episodes[0]; // EP01
  const script = loadJSON(path.join(WORKSPACE, 'EP01', 'script.json'));
  if (!script) throw new Error('EP01 script.json not found');

  const allLines = [];
  for (const scene of script.scenes) {
    if (scene.dialogue) allLines.push(...scene.dialogue);
  }

  const episodeCharacters = characterAssets.filter((c) =>
    (episode.characterIds || []).includes(c.characterId)
  );

  const charRefBlock = episodeCharacters.map((c) => `
CHARACTER LOCK: ${c.characterId} — ${c.name}
  AI Generation Prompt: "${c.aiGenerationPrompt}"
  Costume: ${c.costume.default.top}, ${c.costume.default.bottom}
  Accessories: ${(c.costume.default.accessories || []).join(', ')}
  Props: ${(c.costume.props || []).join(', ')}
  Default posture: ${c.physicalBehavior.defaultPosture}
  Signature gesture: ${c.physicalBehavior.signatureGesture}
  Physical states — default: ${c.physicalStateVariants.default} | stressed: ${c.physicalStateVariants.stressed}
  Episode role: ${(c.episodeSummary.find((e) => e.episodeId === episode.id) || {}).role || 'supporting'}
`).join('\n');

  const sbPrompt = fs.readFileSync(path.join(__dirname, 'prompts', 'storyboard.md'), 'utf8');
  const sbUserPrompt = `Create a complete storyboard for episode 1 of "${storyBible.series.title}".

Episode ID: ${episode.id}
Episode Title: ${episode.title}
Logline: ${episode.logline}
Locations: ${episode.locations.join(', ')}

=== LOCKED CHARACTER REFERENCES ===
${charRefBlock}

=== FULL SCRIPT ===
${JSON.stringify(script, null, 2)}

=== ALL DIALOGUE LINES ===
${allLines.map((l) => `- ${l.lineId}: [${l.character}] "${l.line}" (emotion: ${l.emotion})`).join('\n')}

Requirements:
- EXACTLY 10 shots (SH01 through SH10)
- estimatedDuration values MUST sum to EXACTLY 30
- No two consecutive shots with the same shotSize
- Paste each character's aiGenerationPrompt verbatim into characterPromptInsert
- Return ONLY valid JSON`;

  console.log('Generating EP01 storyboard with new schema...');
  const storyboard = await withRetry(() => callLLM(sbPrompt, sbUserPrompt, true, 16000), 3, 2000);
  if (!storyboard.episodeId) storyboard.episodeId = episode.id;

  const totalDuration = storyboard.shots.reduce((s, sh) => s + (sh.estimatedDuration || 0), 0);
  if (totalDuration !== 30) {
    storyboard.shots[storyboard.shots.length - 1].estimatedDuration += 30 - totalDuration;
  }
  storyboard.shots.forEach((sh, i) => { if (!sh.sequenceOrder) sh.sequenceOrder = i + 1; });

  saveJSON(STORYBOARD_OUT, storyboard);
  console.log(`✓ Saved to: ${STORYBOARD_OUT}`);

  console.log('\n' + '='.repeat(60));
  console.log('DONE — preview the outputs:');
  console.log(`  characters: ${CHARACTERS_OUT}`);
  console.log(`  storyboard: ${STORYBOARD_OUT}`);
  console.log('='.repeat(60));
}

main().catch((err) => { console.error('ERROR:', err.message); process.exit(1); });
