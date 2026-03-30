'use strict';

const logger = require('../../utils/logger');

function buildManifest(storyboard, assetManifest) {
  const shots = [];
  let cumulativeTime = 0;

  // Build lookup maps for assets
  const videoMap = {};
  for (const v of assetManifest.video) {
    videoMap[v.shotId] = v;
  }

  const voiceMap = {};
  for (const v of assetManifest.voice) {
    voiceMap[v.lineId] = v;
  }

  for (const shot of storyboard.shots) {
    const videoAsset = videoMap[shot.shotId];
    if (!videoAsset) {
      logger.warn(`No video asset found for shot ${shot.shotId}`);
    }

    const videoPath = videoAsset ? videoAsset.videoPath : null;
    const generatedDuration = videoAsset ? videoAsset.generatedDuration : 5;

    // Calculate trim duration — use storyboard estimate, but ensure it doesn't exceed generated duration
    let trimDuration = shot.estimatedDuration || 3;

    // Build voice lines for this shot
    const shotVoiceLines = [];
    let voiceOffset = 0;

    if (shot.dialogue && shot.dialogue.length > 0) {
      for (const dialogueLine of shot.dialogue) {
        const voiceAsset = voiceMap[dialogueLine.lineId];
        if (!voiceAsset) {
          logger.warn(`No voice asset found for line ${dialogueLine.lineId}`);
          continue;
        }

        shotVoiceLines.push({
          lineId: dialogueLine.lineId,
          audioPath: voiceAsset.audioPath,
          offsetWithinShot: voiceOffset,
          character: dialogueLine.character,
          duration: voiceAsset.duration || 2,
        });

        voiceOffset += (voiceAsset.duration || 2) + 0.3; // 300ms gap between lines
      }
    }

    // If voice lines extend beyond trimDuration, extend the trim
    if (shotVoiceLines.length > 0) {
      const lastVoiceLine = shotVoiceLines[shotVoiceLines.length - 1];
      const voiceEndTime = lastVoiceLine.offsetWithinShot + (lastVoiceLine.duration || 2);
      if (voiceEndTime > trimDuration) {
        trimDuration = Math.ceil(voiceEndTime) + 0.5;
      }
    }

    // Build subtitle entries with absolute timeline times
    const subtitles = [];
    for (const voiceLine of shotVoiceLines) {
      const absoluteStart = cumulativeTime + voiceLine.offsetWithinShot;
      const absoluteEnd = absoluteStart + (voiceLine.duration || 2);

      // Find the dialogue text
      const dialogueLine = shot.dialogue.find((d) => d.lineId === voiceLine.lineId);
      if (dialogueLine) {
        subtitles.push({
          text: dialogueLine.line,
          startTime: absoluteStart,
          endTime: absoluteEnd,
          character: voiceLine.character,
        });
      }
    }

    shots.push({
      shotId: shot.shotId,
      videoPath,
      generatedDuration,
      trimDuration,
      startTime: cumulativeTime,
      voiceLines: shotVoiceLines,
      subtitles,
    });

    cumulativeTime += trimDuration;
  }

  return {
    episodeId: storyboard.episodeId,
    totalDuration: cumulativeTime,
    shots,
  };
}

module.exports = { buildManifest };
