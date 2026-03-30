'use strict';

const costs = {
  llm: 0,
  images: 0,
  video: 0,
  voice: 0,
};

function addCost(service, amount) {
  if (!(service in costs)) {
    costs[service] = 0;
  }
  costs[service] += amount;
}

function getSummary() {
  const total = Object.values(costs).reduce((sum, val) => sum + val, 0);
  return {
    llm: costs.llm,
    images: costs.images,
    video: costs.video,
    voice: costs.voice,
    total,
  };
}

function reset() {
  costs.llm = 0;
  costs.images = 0;
  costs.video = 0;
  costs.voice = 0;
}

function loadFromState(savedCosts) {
  if (!savedCosts) return;
  for (const [key, val] of Object.entries(savedCosts)) {
    if (key in costs) {
      costs[key] = val || 0;
    }
  }
}

module.exports = { addCost, getSummary, reset, loadFromState };
