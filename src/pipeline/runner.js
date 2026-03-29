'use strict';

const path = require('path');
const readline = require('readline');
const { createRun } = require('../utils/workspace');
const { initState, loadState, saveState, isDone, markDone, initEpisodePhase } = require('./state');
const costTracker = require('../utils/cost-tracker');
const logger = require('../utils/logger');

const developmentPhase = require('../phases/01-development');
const charactersPhase = require('../phases/01b-characters');
const scriptingPhase = require('../phases/02-scripting');
const storyboardPhase = require('../phases/03-storyboard');
const assetsPhase = require('../phases/04-assets');
const assemblyPhase = require('../phases/05-assembly');

async function waitForEnter(prompt) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(prompt, () => {
      rl.close();
      resolve();
    });
  });
}

async function run(idea, options = {}) {
  let state;

  if (options.resume) {
    logger.setPhase('RUNNER');
    logger.info(`Resuming run from: ${options.resume}`);
    state = loadState(options.resume);
    if (!state) {
      throw new Error(`Could not load state from: ${options.resume}`);
    }
    // Restore cost tracker from saved state
    costTracker.loadFromState(state.cost);
  } else {
    const { runId, workspacePath } = createRun(idea);
    logger.setPhase('RUNNER');
    logger.info(`Starting new run: ${runId}`);
    logger.info(`Workspace: ${workspacePath}`);
    state = initState(runId, workspacePath, idea);
  }

  // Phase 1: Development (Story Bible)
  logger.setPhase('DEVELOPMENT');
  if (!isDone(state, 'development')) {
    logger.info('Running Phase 1: Development (Story Bible)...');
    await developmentPhase.run(state);
    markDone(state, 'development');
    logger.success('Phase 1 complete.');
  } else {
    logger.info('Phase 1 already complete, skipping.');
  }

  // Load story bible to get episode list
  const storyBiblePath = path.join(state.workspacePath, 'story-bible.json');
  const { loadJSON } = require('../utils/workspace');
  const storyBible = loadJSON(storyBiblePath);
  if (!storyBible) {
    throw new Error('story-bible.json not found after development phase');
  }
  const episodes = storyBible.episodes;

  // Initialize episode phase tracking
  for (const episode of episodes) {
    initEpisodePhase(state, 'assets', episode.id);
    initEpisodePhase(state, 'assembly', episode.id);
  }

  // Phase 1.5: Character Assets
  logger.setPhase('CHARACTERS');
  if (!isDone(state, 'characters')) {
    logger.info('Running Phase 1.5: Character Assets...');
    await charactersPhase.run(state, storyBible);
    markDone(state, 'characters');
    logger.success('Phase 1.5 complete.');
  } else {
    logger.info('Phase 1.5 already complete, skipping.');
  }

  // Load character assets (used by scripting and storyboard)
  const charactersPath = path.join(state.workspacePath, 'characters.json');
  const characterAssets = loadJSON(charactersPath);
  if (!characterAssets) {
    throw new Error('characters.json not found after characters phase');
  }

  // Phase 2: Scripting
  logger.setPhase('SCRIPTING');
  if (!isDone(state, 'scripting')) {
    logger.info('Running Phase 2: Scripting...');
    await scriptingPhase.run(state, storyBible, characterAssets);
    markDone(state, 'scripting');
    logger.success('Phase 2 complete.');
  } else {
    logger.info('Phase 2 already complete, skipping.');
  }

  // Phase 3: Storyboard
  logger.setPhase('STORYBOARD');
  if (!isDone(state, 'storyboard')) {
    logger.info('Running Phase 3: Storyboard...');
    await storyboardPhase.run(state, storyBible, characterAssets);
    markDone(state, 'storyboard');
    logger.success('Phase 3 complete.');
  } else {
    logger.info('Phase 3 already complete, skipping.');
  }

  // PAUSE: Let user review storyboards
  logger.setPhase('RUNNER');
  console.log('\n' + '='.repeat(60));
  console.log('📋 Storyboard files are ready for review.');
  console.log('');
  console.log('Storyboard files:');
  for (const episode of episodes) {
    const sbPath = path.join(state.workspacePath, episode.id, 'storyboard.json');
    console.log(`  ${sbPath}`);
  }
  console.log('');
  console.log('Edit the imagePrompt/videoPrompt fields as needed.');
  console.log('='.repeat(60) + '\n');

  await waitForEnter('Press ENTER when ready to generate assets... ');

  // Phase 4: Assets
  logger.setPhase('ASSETS');
  for (const episode of episodes) {
    if (!isDone(state, 'assets', episode.id)) {
      logger.info(`Generating assets for ${episode.id}...`);
      await assetsPhase.run(state, episode.id, storyBible);
      markDone(state, 'assets', episode.id);
      // Update cost in state
      state.cost = costTracker.getSummary();
      saveState(state);
      logger.success(`Assets for ${episode.id} complete.`);
    } else {
      logger.info(`Assets for ${episode.id} already complete, skipping.`);
    }
  }

  // Phase 5: Assembly
  logger.setPhase('ASSEMBLY');
  const outputPaths = [];
  for (const episode of episodes) {
    if (!isDone(state, 'assembly', episode.id)) {
      logger.info(`Assembling video for ${episode.id}...`);
      const outputPath = await assemblyPhase.run(state, episode.id);
      outputPaths.push({ episodeId: episode.id, outputPath });
      markDone(state, 'assembly', episode.id);
      // Update cost in state
      state.cost = costTracker.getSummary();
      saveState(state);
      logger.success(`Assembly for ${episode.id} complete.`);
    } else {
      const outputPath = path.join(state.workspacePath, episode.id, `${episode.id}-output.mp4`);
      outputPaths.push({ episodeId: episode.id, outputPath });
      logger.info(`Assembly for ${episode.id} already complete, skipping.`);
    }
  }

  // Final summary
  const costSummary = costTracker.getSummary();
  state.cost = costSummary;
  saveState(state);

  console.log('\n' + '='.repeat(60));
  console.log('✅ PIPELINE COMPLETE');
  console.log('='.repeat(60));
  console.log('\nOutput files:');
  for (const { episodeId, outputPath } of outputPaths) {
    console.log(`  ${episodeId}: ${outputPath}`);
  }
  console.log('\nCost Summary:');
  console.log(`  LLM:    $${costSummary.llm.toFixed(4)}`);
  console.log(`  Images: $${costSummary.images.toFixed(4)}`);
  console.log(`  Video:  $${costSummary.video.toFixed(4)}`);
  console.log(`  Voice:  $${costSummary.voice.toFixed(4)}`);
  console.log(`  TOTAL:  $${costSummary.total.toFixed(4)}`);
  console.log('='.repeat(60) + '\n');

  return { outputPaths, cost: costSummary };
}

module.exports = { run };
