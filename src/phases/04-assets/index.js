'use strict';

const path = require('path');
const { fal } = require('@fal-ai/client');
const { loadJSON, saveJSON, getEpisodePath } = require('../../utils/workspace');
const { generateImagesForEpisode } = require('./images');
const { generateVideosForEpisode } = require('./video');
const { generateVoiceForEpisode } = require('./voice');
const logger = require('../../utils/logger');

async function run(state, episodeId, storyBible) {
  logger.setPhase('ASSETS');

  // Configure fal.ai
  fal.config({ credentials: process.env.FAL_KEY });

  const episodePath = getEpisodePath(state.workspacePath, episodeId);

  // Load storyboard for this episode
  const storyboardPath = path.join(episodePath, 'storyboard.json');
  const storyboard = loadJSON(storyboardPath);
  if (!storyboard) {
    throw new Error(`Storyboard not found for ${episodeId} at ${storyboardPath}`);
  }

  // Check if manifest already exists
  const manifestPath = path.join(episodePath, 'assets', 'manifest.json');
  const existingManifest = loadJSON(manifestPath);
  if (existingManifest) {
    logger.info(`Asset manifest for ${episodeId} already exists, skipping generation.`);
    return existingManifest;
  }

  logger.info(`Starting parallel asset generation for ${episodeId}...`);

  // Run images, video, and voice in parallel
  const [imageResults, videoResults, voiceResults] = await Promise.all([
    generateImagesForEpisode(storyboard, episodePath),
    generateVideosForEpisode(storyboard, episodePath),
    generateVoiceForEpisode(storyboard, storyBible, episodePath),
  ]);

  // Build and save asset manifest
  const manifest = {
    episodeId,
    images: imageResults,
    video: videoResults,
    voice: voiceResults,
  };

  saveJSON(manifestPath, manifest);
  logger.success(`Asset manifest for ${episodeId} saved with ${imageResults.length} images, ${videoResults.length} videos, ${voiceResults.length} voice lines.`);

  return manifest;
}

module.exports = { run };
