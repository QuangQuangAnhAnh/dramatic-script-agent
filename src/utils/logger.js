'use strict';

const COLORS = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  gray: '\x1b[90m',
};

function getTimestamp() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

let currentPhase = 'MAIN';

function setPhase(phase) {
  currentPhase = phase.toUpperCase();
}

function formatPrefix(level) {
  return `${COLORS.gray}[${getTimestamp()}]${COLORS.reset} ${COLORS.bright}[${currentPhase}]${COLORS.reset}`;
}

function info(message, ...args) {
  console.log(`${formatPrefix()} ${COLORS.cyan}ℹ${COLORS.reset} ${message}`, ...args);
}

function warn(message, ...args) {
  console.warn(`${formatPrefix()} ${COLORS.yellow}⚠${COLORS.reset} ${message}`, ...args);
}

function error(message, ...args) {
  console.error(`${formatPrefix()} ${COLORS.red}✖${COLORS.reset} ${message}`, ...args);
}

function success(message, ...args) {
  console.log(`${formatPrefix()} ${COLORS.green}✔${COLORS.reset} ${message}`, ...args);
}

module.exports = { info, warn, error, success, setPhase };
