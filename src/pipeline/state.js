'use strict';

const path = require('path');
const { saveJSON, loadJSON } = require('../utils/workspace');

function getStatePath(workspacePath) {
  return path.join(workspacePath, 'state.json');
}

function initState(runId, workspacePath, idea) {
  const state = {
    runId,
    workspacePath,
    idea,
    phases: {
      development: 'pending',
      characters: 'pending',
      scripting: 'pending',
      storyboard: 'pending',
      assets: {},
      assembly: {},
    },
    cost: {
      llm: 0,
      images: 0,
      video: 0,
      voice: 0,
    },
  };
  saveState(state);
  return state;
}

function loadState(workspacePath) {
  const statePath = getStatePath(workspacePath);
  return loadJSON(statePath);
}

function saveState(state) {
  const statePath = getStatePath(state.workspacePath);
  saveJSON(statePath, state);
}

function isDone(state, phase, episodeId) {
  if (episodeId !== undefined) {
    const phaseObj = state.phases[phase];
    if (!phaseObj || typeof phaseObj !== 'object') return false;
    return phaseObj[episodeId] === 'done';
  }
  return state.phases[phase] === 'done';
}

function markDone(state, phase, episodeId) {
  if (episodeId !== undefined) {
    if (!state.phases[phase] || typeof state.phases[phase] !== 'object') {
      state.phases[phase] = {};
    }
    state.phases[phase][episodeId] = 'done';
  } else {
    state.phases[phase] = 'done';
  }
  saveState(state);
}

function initEpisodePhase(state, phase, episodeId) {
  if (!state.phases[phase] || typeof state.phases[phase] !== 'object') {
    state.phases[phase] = {};
  }
  if (!state.phases[phase][episodeId]) {
    state.phases[phase][episodeId] = 'pending';
  }
  saveState(state);
}

module.exports = { initState, loadState, saveState, isDone, markDone, initEpisodePhase };
