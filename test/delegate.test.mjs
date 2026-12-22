import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test as base } from 'node:test';
import { SKILL, sleep, startTool, tempDir, world } from './helpers.mjs';

const test = (name, fn) => base(name, { concurrency: true, timeout: 60_000 }, fn);
const FILE = 'src/số điện.js';

test('a full run: write, one fix, reviews, checks, commit', (t) => {
  const w = world(t);
  w.mode('good');
  const s = w.start();
  assert.equal(s.code, 0, s.err);
  const { id, workdir, branch } = s.json;
  assert.ok(!fs.existsSync(path.join(workdir, '.env')), 'the worktree must not contain .env');

  const first = w.run('write', id);
  assert.equal(first.code, 0, first.err);
  assert.deepEqual(first.json.changed, [{ status: 'A', file: FILE }]);
  assert.equal(JSON.parse(fs.readFileSync(`${w.modeFile}.env`)).MY_API_KEY, undefined);

  assert.match(w.run('write', id).err, /--findings/);
  const findings = path.join(w.dir, 'findings.json');
  fs.writeFileSync(findings, '[{"problem":"FIXME-X"}]');
  assert.equal(w.run('write', id, '--findings', findings).code, 0);
  assert.match(fs.readFileSync(`${w.modeFile}.input`, 'utf8'), /FIXME-X/);
  assert.match(w.run('write', id, '--findings', findings).err, /Round limit/);

  const r = w.run('review', id);
  assert.equal(r.code, 0, r.err);
  assert.equal(r.json.findings.length, 5);
  assert.equal(r.json.dropped, 2);
  assert.equal(r.json.findings[0].severity, 'blocker');
  assert.equal(r.json.findings[1].inDiff, true);
  assert.equal(w.run('review', id).code, 0);
  assert.match(w.run('review', id).err, /Review limit/);

  assert.match(w.run('commit', id, '-m', 'x').err, /checks have not passed/);
  assert.equal(w.run('check', id).json.pass, true);
  fs.appendFileSync(path.join(workdir, 'src/a.js'), '2\n');
  assert.match(w.run('commit', id, '-m', 'x').err, /checks have not passed/);
  assert.equal(w.run('check', id).code, 0);
  assert.deepEqual(w.prove(id).json.warnings, ['The code changed after the last review.']);
  const c = w.run('commit', id, '-m', 'feat');
  assert.equal(c.code, 0, c.err);
  assert.equal(w.git(w.repo, 'log', '--oneline', 'main').split('\n').length, 1);
  assert.equal(w.git(w.repo, 'status', '--porcelain'), '');

  const next = w.start();
  assert.equal(next.code, 0, next.err);
  assert.equal(next.json.workdir, workdir);
  assert.notEqual(next.json.branch, branch);
});

test('unfinished work in the worktree is never overwritten', (t) => {
  const w = world(t);
  w.mode('good');
  const s = w.start();
  w.run('write', s.json.id);
  assert.match(w.start().err, /uncommitted work/);
  assert.ok(fs.existsSync(path.join(s.json.workdir, FILE)));
});

for (const [mode, reason] of [['env', /secret file/], ['outside', /outside the allowed/], ['mig', /existing migration/]]) {
  test(`scope: ${mode} changes are refused`, (t) => {
    const w = world(t);
    w.mode(mode);
    const { id } = w.start().json;
    const r = w.run('write', id);
    assert.equal(r.code, 3, r.err);
    assert.match(r.json.violations.join(), reason);
    assert.match(w.run('commit', id, '-m', 'x').err, /Refusing/);
    assert.match(w.run('review', id).err, /Not sent/);
  });
}

test('a diff that contains a key is not sent for review', (t) => {
  const w = world(t);
  w.mode('secret');
  const { id } = w.start().json;
  w.run('write', id);
  assert.match(w.run('review', id).err, /contains a secret/);
});

for (const [mode, reason] of [['crash', /exit 7/], ['badjson', /valid JSON/]]) {
  test(`worker failure: ${mode}`, (t) => {
    const w = world(t);
    w.mode(mode);
    const r = w.run('write', w.start().json.id);
    assert.equal(r.code, 2);
    assert.match(r.err, reason);
  });
}

test('a timeout stops the worker and everything it started', async (t) => {
  const w = world(t);
  w.mode('hang');
  w.env.DELEGATE_WRITE_MS = '3000';
  const r = w.run('write', w.start().json.id);
  assert.match(r.err, /time limit/);
  await sleep(300);
  assert.throws(() => process.kill(Number(fs.readFileSync(`${w.modeFile}.pid`)), 0));
  assert.deepEqual(fs.readdirSync(w.env.DELEGATE_RUNS).filter((n) => n.endsWith('.lock')), []);
});

test('a failing check is reported and blocks the commit', (t) => {
  const w = world(t);
  w.mode('good');
  const { id } = w.start({ checks: [{ cmd: 'node -e "console.log(\'BOOM\');process.exit(1)"' }] }).json;
  w.run('write', id);
  const c = w.run('check', id);
  assert.equal(c.code, 4);
  assert.match(c.json.results[0].tail, /BOOM/);
  assert.match(w.run('commit', id, '-m', 'x').err, /checks/);
});

test('a check whose command ends in .js or .mjs is run as a command', (t) => {
  const w = world(t);
  w.write('t/a.js', 'process.exit(0)\n');
  w.write('t/b.mjs', 'process.exit(3)\n');
  w.git(w.repo, 'add', '.');
  w.git(w.repo, 'commit', '-qm', 'tests');
  const c = w.run('check', w.start({ checks: [{ cmd: 'node t/a.js' }, { cmd: 'node t/b.mjs' }] }).json.id);
  assert.deepEqual(c.json.results.map((r) => r.exit), [0, 3]);
});

test('an existing test can be locked while new ones are allowed', (t) => {
  const w = world(t);
  w.write('test/old.test.js', '1\n');
  w.git(w.repo, 'add', '.');
  w.git(w.repo, 'commit', '-qm', 'tests');
  const { id, workdir } = w.start({ allowed: ['test/**'], forbidden: ['test/old.test.js'] }).json;
  fs.writeFileSync(path.join(workdir, 'test/new.test.js'), '2\n');
  assert.equal(w.run('check', id).json.pass, true);
  fs.writeFileSync(path.join(workdir, 'test/old.test.js'), '');
  assert.equal(w.run('check', id).json.pass, true);
  assert.match(w.run('commit', id, '-m', 'x').err, /old\.test\.js: forbidden/);
  w.git(workdir, 'checkout', '--', 'test/old.test.js');
  assert.equal(w.run('check', id).json.pass, true);
  assert.equal(w.prove(id).code, 0);
  assert.equal(w.run('commit', id, '-m', 'x').code, 0);
});

test('a commit needs evidence for every done item on the current code', (t) => {
  const w = world(t);
  w.mode('good');
  const { id, workdir } = w.start({ done: ['adds the number', 'keeps the old one'] }).json;
  w.run('write', id);
  assert.match(w.prove(id, ['a', 'b']).json.warnings.join(), /checks have not passed/);
  w.run('review', id);
  w.run('check', id);
  for (const bad of [[], ['a'], ['a', 'b', 'c'], ['a', ' '], { 1: 'a', 2: 'b' }]) assert.match(w.prove(id, bad).err, /1\. adds the number\n2\. keeps the old one/);
  const proof = w.prove(id, ['src/a.js:1', 'not proven']);
  assert.deepEqual(proof.json.warnings, []);
  assert.deepEqual(proof.json.items[1], { done: 'keeps the old one', evidence: 'not proven' });

  fs.appendFileSync(path.join(workdir, 'src/a.js'), '2\n');
  w.run('check', id);
  assert.match(w.run('commit', id, '-m', 'x').err, /no evidence/);
  assert.match(w.prove(id, ['a', 'b']).json.warnings.join(), /after the last review/);
  assert.equal(w.run('commit', id, '-m', 'x').code, 0);
});

test('a task that needs a second review is not committed without one on the final code', (t) => {
  const w = world(t);
  w.mode('good');
  const s = w.start({ secondReview: true }).json;
  const { id, workdir } = s;
  assert.equal(s.secondReview, true);
  const edit = () => { fs.appendFileSync(path.join(workdir, 'src/a.js'), '2\n'); w.run('check', id); };
  const refused = () => {
    const p = w.prove(id);
    assert.match(p.json.warnings.join(), /needs a second review/);
    assert.match(w.run('commit', id, '-m', 'x').err, /needs a second review/);
    return p.json.review;
  };
  w.run('write', id);
  w.run('check', id);
  assert.equal(refused(), null);
  w.env.FAKE_AGY = 'quota';
  assert.match(w.run('review', id, '--by', 'agy').err, /quota/);
  assert.equal(refused(), null);

  w.env.FAKE_AGY = '';
  assert.equal(w.run('review', id, '--by', 'agy').code, 0);
  assert.deepEqual(w.prove(id).json.review, { by: 'agy', current: true });
  edit();
  assert.deepEqual(refused(), { by: 'agy', current: false });
  assert.match(w.run('review', id, '--by', 'agy').err, /Review limit/);

  const findings = path.join(w.dir, 'f.json');
  assert.match(w.run('review', id, '--by', 'claude').err, /needs a run id and --findings/);
  assert.match(w.run('review', '--by', 'claude', '--findings', findings).err, /needs a run id and --findings/);
  fs.writeFileSync(findings, '{"findings":[]}');
  assert.match(w.run('review', id, '--by', 'claude', '--findings', findings).err, /JSON array/);
  refused();
  fs.writeFileSync(findings, '[]');
  assert.equal(w.run('review', id, '--by', 'claude', '--findings', findings).json.recorded, 0);
  edit();
  refused();
  w.run('review', id, '--by', 'claude', '--findings', findings);
  assert.deepEqual(w.prove(id).json, { id, items: [{ done: 'it works', evidence: 'src/a.js:1' }], review: { by: 'claude', current: true }, warnings: [] });
  assert.equal(w.run('commit', id, '-m', 'x').code, 0);
});

test('a run without checks can be committed, with a warning', (t) => {
  const w = world(t);
  w.mode('good');
  const { id } = w.start({ checks: [] }).json;
  w.run('write', id);
  assert.match(w.run('commit', id, '-m', 'x').err, /no evidence/);
  assert.match(w.prove(id).json.warnings.join(), /no test was run/);
  assert.equal(w.run('commit', id, '-m', 'x').code, 0);
});

test('reviewing local changes includes new files and leaves the repository alone', (t) => {
  const w = world(t);
  w.mode('good');
  w.write('src/new.js', 'n\n');
  w.append('src/a.js', 'z\n');
  const before = w.git(w.repo, 'status', '--porcelain');
  const r = w.run('review', '--goal', 'x');
  assert.equal(r.code, 0, r.err);
  assert.equal(w.git(w.repo, 'status', '--porcelain'), before);
  const input = fs.readFileSync(`${w.modeFile}.input`, 'utf8');
  assert.match(input, /new\.js/);
  assert.doesNotMatch(input, /REAL=1/);
});

for (const [mode, reason] of [['obj', null], ['text', null], ['quota', /quota reached/], ['empty', /no answer/], ['signin', /not signed in/], ['write', /Files changed/]]) {
  test(`agy reviewer: ${mode}`, (t) => {
    const w = world(t);
    w.env.FAKE_AGY = mode;
    w.append('src/a.js', 'z\n');
    const r = w.run('review', '--by', 'agy');
    if (reason) {
      assert.equal(r.code, 2);
      assert.match(r.err, reason);
    } else {
      assert.equal(r.code, 0, r.err);
      assert.equal(r.json.findings[0].inDiff, true);
    }
  });
}

test('bad input is refused', (t) => {
  const w = world(t);
  assert.match(w.start({ allowed: [] }).err, /allowed/);
  for (const done of [undefined, [], ['  '], [1]]) assert.match(w.start({ done }).err, /done/);
  assert.match(w.start({ secondReview: 'yes' }).err, /secondReview/);
  assert.match(w.run('review', '--by', 'x').err, /--by must be/);
  assert.match(w.run('write', '..').err, /invalid run id/);
  assert.match(w.run('write', 'nope').err, /No such run/);
  assert.match(w.run('start', '--zzz', '1').err, /Unknown option/);
});

test('Codex is found on PATH, and only its own key is passed on', (t) => {
  const w = world(t);
  w.mode('good');
  // npm layout on Windows; a plain executable elsewhere.
  const bin = path.join(w.dir, 'bin');
  const fake = fs.readFileSync(w.env.DELEGATE_CODEX, 'utf8');
  if (process.platform === 'win32') {
    const js = path.join(bin, 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
    fs.mkdirSync(path.dirname(js), { recursive: true });
    fs.writeFileSync(path.join(bin, 'node_modules', '@openai', 'codex', 'package.json'), '{"type":"module"}');
    fs.writeFileSync(js, fake);
    fs.writeFileSync(path.join(bin, 'codex.cmd'), '');
  } else {
    fs.mkdirSync(bin);
    fs.writeFileSync(path.join(bin, 'codex.mjs'), fake);
    fs.writeFileSync(path.join(bin, 'codex'), `#!/bin/sh\nexec "${process.execPath}" "${bin}/codex.mjs" "$@"\n`, { mode: 0o755 });
  }
  delete w.env.DELEGATE_CODEX;
  const key = Object.keys(w.env).find((k) => k.toUpperCase() === 'PATH');
  w.env[key] = bin + path.delimiter + w.env[key];
  w.env.CODEX_API_KEY = 'codex-only';
  const r = w.run('write', w.start().json.id);
  assert.equal(r.code, 0, r.err);
  const seen = JSON.parse(fs.readFileSync(`${w.modeFile}.env`));
  assert.equal(seen.CODEX_API_KEY, 'codex-only');
  assert.equal(seen.MY_API_KEY, undefined);
});

test('Microsoft Store folders are hidden from the worker on Windows only', (t) => {
  const w = world(t);
  w.mode('good');
  const key = Object.keys(w.env).find((k) => k.toUpperCase() === 'PATH');
  const store = ['C:\\Program Files\\WindowsApps\\Microsoft.PowerShell_7', 'C:\\Users\\me\\AppData\\Local\\Microsoft\\WindowsApps'];
  const kept = 'C:\\MyWindowsApps2';
  w.env[key] = [w.env[key], ...store, kept].join(path.delimiter);
  const r = w.run('write', w.start().json.id);
  assert.equal(r.code, 0, r.err);
  const seen = JSON.parse(fs.readFileSync(`${w.modeFile}.env`));
  const value = seen[Object.keys(seen).find((k) => k.toUpperCase() === 'PATH')];
  for (const dir of store) assert.equal(value.includes(dir), process.platform !== 'win32');
  assert.ok(value.includes(kept));
});

// `npx skills add` copies only the skill folder, so nothing in it may depend on the rest of the repository.
test('the skill folder works on its own', (t) => {
  const w = world(t);
  w.mode('good');
  const copy = path.join(w.dir, 'installed', 'task');
  fs.cpSync(SKILL, copy, { recursive: true });
  const text = fs.readFileSync(path.join(copy, 'SKILL.md'), 'utf8');
  assert.doesNotMatch(text, /CLAUDE_PLUGIN_ROOT/);
  const used = [...text.matchAll(/\$\{CLAUDE_SKILL_DIR\}\/([^"`\s]+)/g)].map((m) => m[1]);
  assert.ok(used.length > 0);
  for (const file of used) assert.ok(fs.existsSync(path.join(copy, file)), file);
  w.tool = path.join(copy, used[0]);
  const { id } = w.start().json;
  assert.equal(w.run('write', id).code, 0);
  assert.equal(w.run('review', id).code, 0);
});

test('watch follows new output and new runs', async (t) => {
  const runs = tempDir(t);
  const child = startTool(['watch'], { ...process.env, DELEGATE_RUNS: runs });
  t.after(() => child.kill());
  let out = '';
  child.stdout.on('data', (x) => { out += x; });
  const until = async (pattern) => {
    for (let i = 0; i < 100 && !pattern.test(out); i++) await sleep(100);
    assert.match(out, pattern);
  };
  const makeRun = (id, goal) => {
    const dir = path.join(runs, id);
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'brief.json'), JSON.stringify({ goal }));
    fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ id, log: [] }));
    return dir;
  };
  const says = (text) => Buffer.from(`${JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text } })}\n`);
  await until(/No run yet/);
  const events = path.join(makeRun('2026-a', 'first'), 'write-1.events.jsonl');
  fs.writeFileSync(events, says('xin chào'));
  await until(/says: xin chào/);
  const line = says('số điện');
  fs.appendFileSync(events, line.subarray(0, 62)); // stops inside a character
  await sleep(1200);
  assert.doesNotMatch(out, /điện/);
  fs.appendFileSync(events, line.subarray(62));
  await until(/says: số điện/);
  fs.writeFileSync(path.join(makeRun('2026-b', 'second'), 'review-1-agy.prompt.md'), 'x');
  await until(/second[\s\S]*\[agy\] reviewing/);
  assert.equal(out.match(/xin chào/g).length, 1);
});
