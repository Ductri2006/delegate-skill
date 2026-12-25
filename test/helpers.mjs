import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SKILL = path.join(HERE, '..', 'skills', 'task');
export const TOOL = path.join(SKILL, 'runtime', 'delegate.mjs');
export const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export function tempDir(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'delegate-test-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
  return dir;
}

// A throwaway repository, plus a delegate that talks to fake agents instead of real ones.
export function world(t) {
  const dir = tempDir(t);
  const repo = path.join(dir, 'app');
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    fs.writeFileSync(path.join(repo, file), text);
  };
  const git = (cwd, ...args) => {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  write('src/a.js', '1\n');
  write('README.md', 'r\n');
  write('db/migration/V1__a.sql', 'create\n');
  write('.gitignore', '.env\n');
  write('.env', 'REAL=1\n');
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, 'config', 'user.email', 'test@example.com');
  git(repo, 'config', 'user.name', 'test');
  git(repo, 'config', 'core.autocrlf', 'false');
  git(repo, 'add', '.');
  git(repo, 'commit', '-qm', 'init');

  const modeFile = path.join(dir, 'mode');
  const env = {
    ...process.env,
    DELEGATE_CODEX: path.join(HERE, 'fake-codex.mjs'),
    DELEGATE_AGY: path.join(HERE, 'fake-agy.mjs'),
    DELEGATE_RUNS: path.join(dir, 'runs'),
    DELEGATE_WT: path.join(dir, 'worktrees'),
    DELEGATE_WRITER: '',
    DELEGATE_AGY_MODEL: '',
    FAKE_MODE_FILE: modeFile,
    MY_API_KEY: 'must-not-leak',
  };
  const run = (...args) => {
    const r = spawnSync(process.execPath, [w.tool, ...args], { cwd: repo, env, encoding: 'utf8' });
    let json = null;
    try { json = JSON.parse(r.stdout); } catch { /* the test checks stderr instead */ }
    return { code: r.status, json, err: r.stderr };
  };
  const start = (brief = {}) => {
    const file = path.join(dir, 'brief.json');
    fs.writeFileSync(file, JSON.stringify({ goal: 'g', allowed: ['src/**', 'db/**'], done: ['it works'], checks: [{ cmd: 'node -e "process.exit(0)"' }], ...brief }));
    return run('start', '--repo', repo, '--brief', file);
  };
  const json = (name, value) => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, JSON.stringify(value));
    return file;
  };
  const decide = (id, list) => run('decide', id, '--decisions', json('decisions.json', list));
  const claude = (id, findings) => run('review', id, '--by', 'claude', '--findings', json('claude.json', findings));
  const prove = (id, evidence = ['src/a.js:1']) => {
    const file = path.join(dir, 'evidence.json');
    fs.writeFileSync(file, JSON.stringify(evidence));
    return run('done', id, '--evidence', file);
  };
  const w = { tool: TOOL, dir, repo, env, git, run, start, prove, decide, claude, write, modeFile, mode: (m) => fs.writeFileSync(modeFile, m), append: (file, text) => fs.appendFileSync(path.join(repo, file), text) };
  return w;
}
export const startTool = (args, env) => spawn(process.execPath, [TOOL, ...args], { env });
