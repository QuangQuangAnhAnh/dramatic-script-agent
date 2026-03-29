'use strict';

const path = require('path');
const { fal } = require('@fal-ai/client');
const { downloadFile } = require('../../utils/download');
const { loadJSON } = require('../../utils/workspace');
const { withRetry } = require('../../utils/retry');
const costTracker = require('../../utils/cost-tracker');
const logger = require('../../utils/logger');

// Approximate cost for FLUX Pro v1.1 per image
const COST_PER_IMAGE = 0.05;

async function generateImage(shot, episodePath) {
  const shotNum = shot.shotId.split('-SH')[1];
  const imagePath = path.join(episodePath, 'assets', 'images', `SH${shotNum}.png`);

  // Check if already exists (resume support)
  const fs = require('fs');
  if (fs.existsSync(imagePath)) {
    logger.info(`Image for ${shot.shotId} already exists, skipping.`);
    return { shotId: shot.shotId, imagePath };
  }

  logger.info(`Generating image for ${shot.shotId}...`);

  const result = await withRetry(async () => {
    return fal.subscribe('fal-ai/flux-pro/v1.1', {
      input: {
        prompt: shot.imagePrompt,
        image_size: 'portrait_4_3',
      },
      logs: false,
    });
  }, 3, 3000);

  // Extract image URL from result
  let imageUrl;
  if (result.data && result.data.images && result.data.images.length > 0) {
    imageUrl = result.data.images[0].url;
  } else if (result.images && result.images.length > 0) {
    imageUrl = result.images[0].url;
  } else {
    throw new Error(`No image URL in fal.ai response for ${shot.shotId}: ${JSON.stringify(result).slice(0, 200)}`);
  }

  await downloadFile(imageUrl, imagePath);
  costTracker.addCost('images', COST_PER_IMAGE);

  logger.success(`Image for ${shot.shotId} saved to ${imagePath}`);
  return { shotId: shot.shotId, imagePath };
}

async function generateImagesForEpisode(storyboard, episodePath) {
  const results = [];
  const shots = storyboard.shots;

  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    process.stdout.write(`\r    Generating image ${i + 1}/${shots.length} for ${storyboard.episodeId}...`);
    const result = await generateImage(shot, episodePath);
    results.push(result);
  }
  process.stdout.write('\n');

  return results;
}

module.exports = { generateImagesForEpisode, generateImage };
