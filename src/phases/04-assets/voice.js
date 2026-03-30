'use strict';

const path = require('path');
const fs = require('fs');
const OpenAI = require('openai');
const { getVoice } = require('../../config/voices');
const { withRetry } = require('../../utils/retry');
const costTracker = require('../../utils/cost-tracker');
const logger = require('../../utils/logger');

// OpenAI TTS-1 pricing: ~$0.015 per 1K characters
const COST_PER_1K_CHARS = 0.015;

// Rough estimate: 32000 bytes per second of audio at 128kbps MP3
const BYTES_PER_SECOND = 16000;

function estimateAudioDuration(filePath) {
  try {
    const stats = fs.statSync(filePath);
    return Math.max(1, Math.round(stats.size / BYTES_PER_SECOND));
  } catch (_) {
    return 2; // default fallback
  }
}

async function generateVoiceLine(lineInfo, episodePath) {
  const { lineId, character, line, archetype, shotNum } = lineInfo;

  // Parse line number from lineId (e.g., EP01-S01-L02 → L02)
  const lineNumMatch = lineId.match(/L(\d+)$/);
  const lineNum = lineNumMatch ? lineNumMatch[1] : '01';

  const audioPath = path.join(episodePath, 'assets', 'voice', `SH${shotNum}-L${lineNum}.mp3`);

  // Check if already exists (resume support)
  if (fs.existsSync(audioPath)) {
    logger.info(`Voice for ${lineId} already exists, skipping.`);
    const duration = estimateAudioDuration(audioPath);
    return { lineId, audioPath, character, duration };
  }

  const voice = getVoice(archetype);
  logger.info(`Generating voice for ${lineId} (${character}, voice: ${voice})...`);

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const audioBuffer = await withRetry(async () => {
    const response = await openai.audio.speech.create({
      model: 'tts-1',
      voice: voice,
      input: line,
    });
    return Buffer.from(await response.arrayBuffer());
  }, 3, 2000);

  const dir = path.dirname(audioPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(audioPath, audioBuffer);

  // Track cost
  const charCount = line.length;
  costTracker.addCost('voice', (charCount / 1000) * COST_PER_1K_CHARS);

  const duration = estimateAudioDuration(audioPath);
  logger.success(`Voice for ${lineId} saved (${duration}s estimated)`);

  return { lineId, audioPath, character, duration };
}

async function generateVoiceForEpisode(storyboard, storyBible, episodePath) {
  // Build a flat list of all voice lines from the storyboard
  const voiceLines = [];

  for (const shot of storyboard.shots) {
    if (!shot.dialogue || shot.dialogue.length === 0) continue;

    const shotNum = shot.shotId.split('-SH')[1];

    for (const dialogueLine of shot.dialogue) {
      // Find character's archetype from story bible
      const character = storyBible.characters.find((c) => c.id === dialogueLine.character);
      const archetype = character ? character.archetype : 'default';

      voiceLines.push({
        lineId: dialogueLine.lineId,
        character: dialogueLine.character,
        line: dialogueLine.line,
        archetype,
        shotNum,
      });
    }
  }

  logger.info(`Generating ${voiceLines.length} voice lines for ${storyboard.episodeId}...`);

  const results = [];
  for (let i = 0; i < voiceLines.length; i++) {
    const lineInfo = voiceLines[i];
    process.stdout.write(`\r    Generating voice ${i + 1}/${voiceLines.length} for ${storyboard.episodeId}...`);
    const result = await generateVoiceLine(lineInfo, episodePath);
    results.push(result);
  }
  process.stdout.write('\n');

  return results;
}

module.exports = { generateVoiceForEpisode, generateVoiceLine };
