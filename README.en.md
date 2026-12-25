# delegate-skill

[Tiếng Việt](README.md)

A Claude Code plugin. You hand over a task, **Claude leads**, **Codex or Antigravity writes the code**, and high-risk changes get a second reviewer. The writer works in its own git worktree, so the folder you have open is not touched.

```text
/delegate:task Validate phone numbers in the sign-up form, with tests
```

> **Experimental (0.1).** The Codex part has run for real on sample repositories on Windows. The Antigravity part has only run for real a few times, writing and reviewing small examples, and has not been tried on larger changes. It also often reports that its quota is used up; another Claude agent then reviews instead. Read the diff before you agree to a commit.

## Working principles

When Codex or Antigravity writes the code (the `build` and `full` modes), a task only counts as finished after all 5 steps:

| | Principle | If it is not met |
|---|---|---|
| 1 | **Know what "done" means before starting.** Every task has at least one item that a test or a line of code can prove. | The task cannot start |
| 2 | **Hand over a clear task.** It says which files may change, which tests are locked, and which tests must run. | Changes outside the scope: no commit |
| 3 | **Tests must pass on exactly the current code.** If the code changes after the tests, they run again. | No commit |
| 4 | **Review the final code.** Claude reads the diff and does not rely on what the writer says it did. `full`, or any change to a sensitive file, also needs a second reviewer: Codex or Antigravity, whichever did not write, or another Claude agent. Nobody reviews their own code. | No commit until the second reviewer has seen the final code, or while a serious finding has no decision. That Claude reads the diff itself relies on instructions only |
| 5 | **Every item needs evidence.** That is the name of a test or a line of code, recorded for the current code. | No commit if even one item is missing, or if it names a line that does not exist |

After all 5 steps, Claude reports to you and commits only when you agree. Read that report closely, because there are things the script cannot check:

- It knows whether evidence is there and whether the lines it names exist, not whether they prove the item.
- It cannot tell whether Claude read the diff. For sensitive files the script asks for a second review by itself; for other `full` tasks, Claude is the one who turns that on. When a Claude agent reviews instead, the script only records the result Claude gives it. The report should name the second reviewer; if it does not, ask.
- If a task lists no test commands, you only get a warning. You also get one when the worktree holds ignored files that a test may depend on.

## Why this plugin

The script checks the refusals above and the limits below instead of only asking for them in a prompt, so Codex and Antigravity cannot relax them. Claude runs the script and is told not to work around it, but the script cannot stop Claude from running `git commit` itself or starting a new run. Keep an eye on the commands Claude asks to run. The conditions for a commit apply to the `build` and `full` modes; in `solo` and `review`, Claude edits the folder you have open.

- At most 2 writes (one write and one fix) and 2 reviews by Codex or Antigravity per task.
- Timeouts: 2 hours to write, 5 minutes to review, 10 minutes for each test command.
- No commit if there are files outside the agreed scope, `.env*` files, edits to existing migrations, or a diff that looks like it contains a key.
- Every serious finding (`blocker` or `major`) needs a decision before a commit: fixed, rejected with a reason, or put off with a reason. A `blocker` cannot be put off. The script does not demand that everything is fixed, so reviews do not go on forever.
- A file counts as sensitive when its path has a word for sign-in, security, passwords, payment or migrations. Add your own patterns with `DELEGATE_SENSITIVE`.
- There is no push, merge or delete command.

Claude is also told to lock the existing tests when it writes the task, and to run the tests of the code that uses what will change. The script does not force Claude to do this, but once a test is locked, it refuses a commit that changes it.

## Similar tools

- [openai/codex-plugin-cc](https://github.com/openai/codex-plugin-cc): OpenAI's official plugin. A good fit if you only want to call Codex from Claude Code.
- [amElnagdy/delegate-skills](https://github.com/amElnagdy/delegate-skills): a separate project, not related to this one. It supports many more CLIs and splits work into lanes.

This repository is smaller and sticks to one fixed workflow with the limits above.

## Requirements

- [Claude Code](https://code.claude.com)
- Node.js 22.5 or newer, and Git
- Codex, signed in: the Codex CLI, or the ChatGPT/Codex extension for VS Code
- Optional: the Antigravity CLI (`agy`), signed in

## Install

Run in a terminal:

```bash
claude plugin marketplace add Ductri2006/delegate-skill
claude plugin install delegate@ductri-delegate
```

Then open a new Claude Code session and type `/delegate:task`.

If you use Claude Code in a terminal, you can also type `/plugin marketplace add ...` and `/plugin install ...` there. The VS Code chat panel does not accept those two commands: use the terminal as above, or send `/plugin` on its own to open the plugin manager.

If you prefer [`npx skills`](https://github.com/vercel-labs/skills), install with the command below and type `/delegate`. The skill only works with Claude Code. Use one way or the other, not both.

```bash
npx skills add Ductri2006/delegate-skill -g -a claude-code --rename delegate
```

To try it without installing, download the repository and run `claude --plugin-dir <repository folder>`.

**Update:** run the two commands below, then open a new Claude Code session. If you installed with `npx skills`, run the install command again.

```bash
claude plugin marketplace update ductri-delegate
claude plugin update delegate@ductri-delegate
```

**Uninstall:** `claude plugin uninstall delegate@ductri-delegate`.

## Use

Claude picks a mode. You can also name one at the end of your request.

| Mode | When | Who does what |
|---|---|---|
| `solo` | Small edits, UI, docs | Claude does it |
| `review` | Medium changes with tricky logic | Claude writes, Codex reviews |
| `build` | Longer work with a clear scope and tests | Codex or Antigravity writes, Claude reviews |
| `full` | Permissions, migrations, security | Codex or Antigravity writes, Claude and one other review |

A `build` task goes like this:

1. Claude reads the code and writes the task: which files may change, which tests are locked, what counts as done, and which tests to run.
2. Claude asks you before it creates the first worktree in a project, then runs the tests once to see which ones were already broken.
3. The writer writes the code. Claude reads the diff, allows at most one round of fixes, and runs the tests.
4. Claude reports what changed, the test results, and the evidence for each item. For example: "A negative percent is rejected: `discount.js:3`, test 'rejects negative discounts'".
5. Claude commits only after you agree.

The `full` mode adds a second reviewer in step 3. If the code changes after that review, it has to be reviewed again before a commit.

**Choosing who does what:** say it in the request.

| To choose | Do this |
|---|---|
| The writer and its model | `/delegate:task <task>, let Antigravity write it with Gemini Helium XHigh` or `..., let Codex write it with gpt-6-luna` |
| The second reviewer | `/delegate:task <task> full, Codex writes, Antigravity reviews` |
| The lead | The lead is the Claude model your session runs on. Pick it with `/model` before you hand over the task |

The second reviewer has to be a different tool than the writer. Gemini Carbon looking at Gemini Helium's code does not count, because both run through Antigravity.

If you say nothing, Codex writes, with the model from your Codex settings. To change the default for good, set `DELEGATE_WRITER=agy` and `DELEGATE_AGY_MODEL`. `agy models` lists the Antigravity models and `agy usage` shows what is left of your quota. Antigravity cannot run the tests itself, so Claude runs them when it has finished.

**Getting the code into your branch:** the commit is on its own branch named `delegate/<task id>`, not on the branch you are working on. Ask Claude to merge it, or do it yourself:

```bash
git diff main...delegate/<task id>    # look at the change; replace main with your branch
git merge delegate/<task id>
```

**Cleaning up:** the plugin never deletes anything. Once the work is merged, look at `git worktree list`, then run `git worktree remove <path>` and `git branch -d delegate/<task id>`. You can also keep the worktree; the next task will use it again.

The project must be a git repository with at least one commit. The worktree starts from the last commit, so uncommitted changes are not in it. Neither are ignored files such as `.env`, so tests that need `.env` may fail.

**Looking back at what was skipped:** type `/delegate:task run audit for this repository`. It lists unfinished tasks and commits that did not go through the plugin. It only reads, blocks nothing, and cannot tell who made those commits.

**Watching the agents:** when a `build` starts, Claude gives you a `watch` command to paste into another terminal. The writer shows each step; `agy` as a reviewer only reports when it is done.

## Privacy and safety

- Your code and the task description go to OpenAI, and to Google if you use `agy`. Usage counts against your own accounts. Do not use this on code you are not allowed to share.
- Codex runs in a sandbox and can only write to the worktree and a private temporary folder. **It can still read other files on your computer.** Only the prompt tells it not to open `.env` files.
- When `agy` writes, it is denied commands, web access and your own project folder. It can only edit the worktree and the temporary folder of the computer. Antigravity itself enforces this; the script only declares it.
- As a reviewer, `agy` is asked to only read, but it may still be able to edit files. If the code changes during a review, the script reports it and discards the result.
- Test commands run with your normal permissions, not in a sandbox. Claude is told to read the diff before running them.
- Secret detection only catches a few common key formats.
- Briefs, logs and reports are kept in `~/.delegate/runs` and may contain parts of your code. Uninstalling the plugin does not delete that folder.

## Settings (environment variables)

| Variable | Meaning | Default |
|---|---|---|
| `DELEGATE_CODEX`, `DELEGATE_AGY` | Full path to the CLI | Found automatically |
| `DELEGATE_MODEL` | Codex model | From your Codex `config.toml` |
| `DELEGATE_WRITER` | Who writes the code: `codex` or `agy` | `codex` |
| `DELEGATE_AGY_MODEL` | Antigravity model | From your Antigravity settings |
| `DELEGATE_WT` | Where worktrees go | `~/.delegate/worktrees` |
| `DELEGATE_RUNS` | Where logs go | `~/.delegate/runs` |
| `DELEGATE_SENSITIVE` | More sensitive files, separated by commas, for example `src/pay/**,lib/crypto/**` | None |
| `DELEGATE_WRITE_MS`, `DELEGATE_REVIEW_MS`, `DELEGATE_CHECK_MS` | Timeouts in milliseconds | 7200000, 300000, 600000 |

## Development

```bash
npm test                              # uses fake agents, no quota needed
claude plugin validate --strict .
```

To report a problem, open an issue with the `STOP` line and the output of `doctor`. To get that output, type `/delegate:task run doctor and show me the output`. Remove your user name from the paths before you post it.

## License

[MIT](LICENSE). A personal project, not affiliated with Anthropic, OpenAI or Google.
