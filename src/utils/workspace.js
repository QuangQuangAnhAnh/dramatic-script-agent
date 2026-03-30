'use strict';

const fs = require('fs');
const path = require('path');

function createRunId(idea) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);
  const slug = idea
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 4)
    .join('-');
  return `run_${timestamp}_${slug}`;
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function createRun(idea) {
  const runId = createRunId(idea);
  const workspaceRoot = path.join(process.cwd(), 'workspace');
  const workspacePath = path.join(workspaceRoot, runId);

  ensureDir(workspacePath);

  // Create standard subdirectories
  ensureDir(path.join(workspacePath, 'assets'));

  return { runId, workspacePath };
}

function getEpisodePath(workspacePath, episodeId) {
  const episodePath = path.join(workspacePath, episodeId);
  ensureDir(episodePath);
  ensureDir(path.join(episodePath, 'assets', 'images'));
  ensureDir(path.join(episodePath, 'assets', 'video'));
  ensureDir(path.join(episodePath, 'assets', 'voice'));
  return episodePath;
}

function saveJSON(filePath, data) {
  const dir = path.dirname(filePath);
  ensureDir(dir);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function loadJSON(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const content = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    return null;
  }
}

module.exports = { createRun, getEpisodePath, saveJSON, loadJSON, ensureDir };
