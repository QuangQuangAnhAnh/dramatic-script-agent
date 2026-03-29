'use strict';

const VOICE_MAP = {
  aggressive_manager: 'onyx',
  nervous_intern: 'nova',
  sarcastic_colleague: 'shimmer',
  ambitious_coworker: 'echo',
  gossipy_assistant: 'shimmer',
  stern_hr: 'fable',
  clueless_boss: 'alloy',
  default: 'alloy',
};

function getVoice(archetype) {
  return VOICE_MAP[archetype] || VOICE_MAP.default;
}

module.exports = { VOICE_MAP, getVoice };
