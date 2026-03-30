'use strict';

const path = require('path');
const { fal } = require('@fal-ai/client');
const { downloadFile } = require('../../utils/download');
const { withRetry } = require('../../utils/retry');
const costTracker = require('../../utils/cost-tracker');
const logger = require('../../utils/logger');

// Approximate cost for Kling video per 5-second clip
const COST_PER_VIDEO_CLIP = 0.28;
const GENERATED_DURATION = 5;

async function generateVideo(shot, episodePath) {
  const fs = require('fs');
  const shotNum = shot.shotId.split('-SH')[1];
  const videoPath = path.join(episodePath, 'assets', 'video', `SH${shotNum}.mp4`);

  // Check if already exists (resume support)
  if (fs.existsSync(videoPath)) {
    logger.info(`Video for ${shot.shotId} already exists, skipping.`);
    return { shotId: shot.shotId, videoPath, generatedDuration: GENERATED_DURATION };
  }

  logger.info(`Generating video for ${shot.shotId}...`);

  const result = await withRetry(async () => {
    return fal.subscribe('fal-ai/kling-video/v1.6/standard/text-to-video', {
      input: {
        prompt: shot.videoPrompt,
        duration: '5',
        aspect_ratio: '9:16',
      },
      logs: false,
      pollInterval: 5000,
    });
  }, 3, 5000);

  // Extract video URL from result
  let videoUrl;
  if (result.data && result.data.video && result.data.video.url) {
    videoUrl = result.data.video.url;
  } else if (result.video && result.video.url) {
    videoUrl = result.video.url;
  } else if (result.data && result.data.videos && result.data.videos.length > 0) {
    videoUrl = result.data.videos[0].url;
  } else {
    throw new Error(`No video URL in fal.ai response for ${shot.shotId}: ${JSON.stringify(result).slice(0, 300)}`);
  }

  await downloadFile(videoUrl, videoPath);
  costTracker.addCost('video', COST_PER_VIDEO_CLIP);

  logger.success(`Video for ${shot.shotId} saved to ${videoPath}`);
  return { shotId: shot.shotId, videoPath, generatedDuration: GENERATED_DURATION };
}

async function generateVideosForEpisode(storyboard, episodePath) {
  const results = [];
  const shots = storyboard.shots;

  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    process.stdout.write(`\r    Generating video ${i + 1}/${shots.length} for ${storyboard.episodeId}...`);
    const result = await generateVideo(shot, episodePath);
    results.push(result);
  }
  process.stdout.write('\n');

  return results;
}

module.exports = { generateVideosForEpisode, generateVideo };
