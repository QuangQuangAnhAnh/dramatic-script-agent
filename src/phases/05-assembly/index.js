'use strict';

const path = require('path');
const { loadJSON, saveJSON, getEpisodePath } = require('../../utils/workspace');
const { buildManifest } = require('./manifest');
const { assembleEpisode } = require('./ffmpeg');
const logger = require('../../utils/logger');

async function run(state, episodeId) {
  logger.setPhase('ASSEMBLY');

  const episodePath = getEpisodePath(state.workspacePath, episodeId);

  // Load storyboard
  const storyboardPath = path.join(episodePath, 'storyboard.json');
  const storyboard = loadJSON(storyboardPath);
  if (!storyboard) {
    throw new Error(`Storyboard not found for ${episodeId} at ${storyboardPath}`);
  }

  // Load asset manifest
  const assetManifestPath = path.join(episodePath, 'assets', 'manifest.json');
  const assetManifest = loadJSON(assetManifestPath);
  if (!assetManifest) {
    throw new Error(`Asset manifest not found for ${episodeId} at ${assetManifestPath}`);
  }

  // Build timeline manifest
  logger.info(`Building timeline manifest for ${episodeId}...`);
  const timelineManifest = buildManifest(storyboard, assetManifest);

  const timelineManifestPath = path.join(episodePath, 'timeline-manifest.json');
  saveJSON(timelineManifestPath, timelineManifest);
  logger.info(`Timeline manifest saved: ${timelineManifestPath}`);
  logger.info(`Total duration: ${timelineManifest.totalDuration.toFixed(1)}s across ${timelineManifest.shots.length} shots`);

  // Assemble final video
  const outputPath = path.join(episodePath, `${episodeId}-output.mp4`);

  logger.info(`Assembling final video for ${episodeId}...`);
  await assembleEpisode(timelineManifest, outputPath);

  logger.success(`Episode ${episodeId} video ready: ${outputPath}`);
  return outputPath;
}

module.exports = { run };
