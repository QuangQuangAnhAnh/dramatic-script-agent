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
  let characterAssets = loadJSON(CHARACTERS_OUT);
  if (characterAssets) {
    console.log('characters_NEW.json already exists, skipping generation.');
  } else {
    console.log('\n' + '='.repeat(60));
    console.log('PHASE 1.5 — CHARACTER ASSETS');
    console.log('='.repeat(60));

    const charPrompt = fs.readFileSync(path.join(__dirname, 'prompts', 'characters.md'), 'utf8');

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
Name: ${c.name} | Role: ${c.role} | Archetype: ${c.archetype}
Personality: ${c.personality}
Appearance (seed): ${c.appearance}
Voice Style (seed): ${c.voiceStyle}
Logline: ${c.logline}
Episode appearances: ${(episodeSummaryByCharacter[c.id] || []).map((e) => `${e.episodeId} ("${e.title}") — ${e.logline}`).join('; ')}
`).join('\n')}

Return ONLY a valid JSON array, one object per character`;

    console.log('Generating character assets...');
    characterAssets = await withRetry(() => callLLM(charPrompt, charUserPrompt, true, 16000), 3, 2000);
    saveJSON(CHARACTERS_OUT, characterAssets);
    console.log(`✓ Saved: ${CHARACTERS_OUT}`);
  }

  // ── Phase 3: Storyboard for EP01 (new schema, 2-batch) ───────────────────
  console.log('\n' + '='.repeat(60));
  console.log('PHASE 3 — STORYBOARD EP01 (new schema, 2 batches of 5 shots)');
  console.log('='.repeat(60));

  const sbPrompt = fs.readFileSync(path.join(__dirname, 'prompts', 'storyboard.md'), 'utf8');
  const episode = storyBible.episodes[0]; // EP01
  const script = loadJSON(path.join(WORKSPACE, 'EP01', 'script.json'));
  if (!script) throw new Error('EP01 script.json not found');

  const allLines = [];
  for (const scene of script.scenes) {
    if (scene.dialogue) allLines.push(...scene.dialogue);
  }

  // Build character ref block
  const episodeCharacters = characterAssets.filter((c) => (episode.characterIds || []).includes(c.characterId));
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

  function buildBatchPrompt(batchNum, shotStart, shotEnd) {
    const shotIds = Array.from({ length: shotEnd - shotStart + 1 }, (_, i) => {
      const n = shotStart + i;
      return `EP01-SH${String(n).padStart(2, '0')}`;
    });
    const batchLabel = batchNum === 1 ? 'first half' : 'second half';
    return `Create the ${batchLabel} storyboard (shots ${shotStart}-${shotEnd}) for episode 1 of "${storyBible.series.title}".

Episode ID: EP01 | Title: ${episode.title} | Logline: ${episode.logline}
Locations: ${episode.locations.join(', ')}

=== LOCKED CHARACTER REFERENCES ===
${charRefBlock}

=== FULL SCRIPT ===
${JSON.stringify(script, null, 2)}

=== ALL DIALOGUE LINES ===
${allLines.map((l) => `- ${l.lineId}: [${l.character}] "${l.line}" (emotion: ${l.emotion})`).join('\n')}

=== BATCH INSTRUCTIONS ===
- Generate EXACTLY ${shotEnd - shotStart + 1} shots: ${shotIds.join(', ')}
- sequenceOrder values: ${Array.from({ length: shotEnd - shotStart + 1 }, (_, i) => shotStart + i).join(', ')}
- estimatedDuration values MUST sum to EXACTLY 15 seconds
- ${batchNum === 1 ? 'Cover the BEGINNING of the episode (first half of the script, roughly scenes 1-2)' : 'Cover the SECOND HALF (remaining scenes, end on the emotional cliffhanger)'}
- ${batchNum === 1 ? 'Distribute roughly the first half of dialogue lines' : 'Distribute ALL remaining unassigned dialogue lines — every line must appear exactly once across both batches'}
- No two consecutive shots may have the same shotSize
- Return ONLY a valid JSON array of ${shotEnd - shotStart + 1} shot objects (NOT wrapped in any outer object)

Shot schema for each array element:
{
  "shotId":"string","sequenceOrder":number,"sceneNumber":number,
  "visualFrame":{"composition":"string","subjectPlacement":"string","depth":"string","keyVisualElements":{"characters":[],"props":[],"environment":"string"}},
  "cameraSpec":{"shotSize":"string","angle":"string","movement":"string","lens":"string","stabilization":"string"},
  "action":{"physicalActions":[],"blocking":"string","characterInteractions":"string"},
  "characterContinuity":[{"characterId":"string","costumeRef":"string","props":[],"physicalState":"string","characterPromptInsert":"string (verbatim from character lock)"}],
  "audio":{"dialogue":[],"voiceOver":null,"sfx":[],"musicCue":"string or null"},
  "timing":{"estimatedDuration":number,"beatTiming":"string"},
  "emotionAndIntent":{"emotionalTone":"string","narrativePurpose":"string"},
  "lightingAndStyle":{"lightingType":"string","timeOfDay":"string","colorGrading":"string"},
  "environmentSetting":{"location":"string","interior":true,"timeOfDay":"string","atmosphere":"string"},
  "transition":{"cutType":"string","toShotId":"string or null","transitionNote":"string or null"},
  "continuityNotes":{"propsPosition":"string","characterPosition":"string","sceneCoherence":"string"},
  "aiGeneration":{"imagePrompt":"string (MUST start with: modern office environment, cinematic lighting, shallow depth of field, Sony A7 footage style, photorealistic, 8K quality)","videoPrompt":"string (MUST start with: cinematic office drama, smooth camera movement, professional lighting, shallow depth of field, realistic)","styleKeywords":[],"characterLockRefs":[],"seed":null,"consistencyNote":"string"},
  "postProduction":{"editingIntent":"string","vfxNotes":"string or null","colorGradingDirection":"string"}
}

VERIFY: estimatedDuration values must sum to exactly 15.`;
  }

  console.log('Generating batch 1 (SH01-SH05)...');
  const batch1 = await withRetry(() => callLLM(sbPrompt, buildBatchPrompt(1, 1, 5), true, 16000), 3, 2000);

  console.log('Generating batch 2 (SH06-SH10)...');
  const batch2 = await withRetry(() => callLLM(sbPrompt, buildBatchPrompt(2, 6, 10), true, 16000), 3, 2000);

  const allShots = [...batch1, ...batch2];
  allShots.forEach((sh, i) => { sh.sequenceOrder = i + 1; });

  const totalDuration = allShots.reduce((s, sh) => s + (sh.estimatedDuration || 0), 0);
  if (totalDuration !== 30) {
    allShots[allShots.length - 1].estimatedDuration += 30 - totalDuration;
  }

  const storyboard = { episodeId: 'EP01', title: episode.title, shots: allShots };
  saveJSON(STORYBOARD_OUT, storyboard);
  console.log(`✓ Saved: ${STORYBOARD_OUT}`);

  console.log('\n' + '='.repeat(60));
  console.log('DONE');
  console.log(`  characters: ${CHARACTERS_OUT}`);
  console.log(`  storyboard: ${STORYBOARD_OUT}`);
  console.log('='.repeat(60));
}

main().catch((err) => { console.error('ERROR:', err.message); process.exit(1); });
