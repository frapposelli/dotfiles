# AGENTS.md

Personal dotfiles for macOS (Apple silicon), managed with [rcm](https://github.com/thoughtbot/rcm). The repo is public: never commit keys, tokens, hostnames or addresses that aren't already public.

## How files get to `~`

- `rcup` links files from this repo into `~`. A path maps to `~/.<path>`: `tag-fish/config/fish/config.fish` becomes `~/.config/fish/config.fish`, `gitconfig` becomes `~/.gitconfig`. Nothing in the repo is dot-prefixed (rcm skips such names).
- Root files always link. `tag-<name>/` links only when `<name>` is in `TAGS` (`rcrc`). `EXCLUDES` in `rcrc` keeps things out of `~`: **a new root file that isn't meant for `~` must be added to `EXCLUDES`**, as `AGENTS.md`, `README.md`, `omp/` and `setup/` are.
- rcm links each file, not directories, unless `SYMLINK_DIRS` says otherwise. A big tree costs about 40 ms per file on every `rcup`; that is why vim was removed.
- `hooks/post-up` runs after every `rcup` (omp profile setup, ~5 s, skipped when `omp` isn't installed). Use `rcup -K` to skip hooks.
- Deleting a file here does not remove its link in `~`. Remove the dangling link by hand.

## Layout

| Path | What |
| --- | --- |
| `tag-fish/` | `conf.d/00-env.fish` (environment and PATH, every shell), `config.fish` (interactive only), `fish_plugins` (fisher), `config/mise/config.toml` (tool versions), functions, completions |
| `tag-mac/` | `Brewfile`, `macos` defaults script, WezTerm and iTerm2 |
| `tag-ssh/`, `tag-tmux/`, `gitconfig`, `gitignore_global`, `tigrc` | what they say |
| `omp/` | [omp](https://omp.sh) agent profiles `cubbit` and `o`, see below |
| `setup/` | `mac.sh` bootstrap, `dock.sh`, `detect-mac-type.sh`. Not linked |
| `hooks/` | rcm hooks |

## Rules that bite

- **Never run `setup/mac.sh` or `tag-mac/macos`.** Both use `sudo` and change system state (login shell, defaults). Reading them is fine.
- **fish: keep the split.** `conf.d/00-env.fish` is read by every fish, including the non-interactive ones agents start: environment and PATH only, no subprocesses that matter at a prompt. It must sort before Homebrew's vendor snippets (`mise-activate.fish`), which is why it is called `00-`. Everything interactive goes in `config.fish` after `status is-interactive; or return`.
- **PATH: `fish_add_path -g`**, never `set -x PATH` or a bare `fish_add_path` (that writes a universal variable that outlives the config). Machine-local additions go in untracked `~/.config/fish/local.fish`, which `00-env.fish` sources; installers that append to `config.fish` should be moved there.
- **ssh-agent:** one Homebrew agent on `~/.ssh/agent.sock`, started by `config.fish`. Never `eval (ssh-agent -c)`: it leaks an agent per shell.
- **Machine state stays out of git:** `fish_variables`, `~/.stCommitMsg`, anything in `~/.ssh` except `tag-ssh/ssh/config`, `~/.config/fish/local.fish`, `~/.config/op/*.env`.
- **Secrets: 1Password, never on disk.** `opx` (`tag-fish/config/fish/functions/opx.fish`) reads `NAME=op://…` lines from a machine-local env file with `op read` and exports them to one command only. `o` and `omc` (defined in `conf.d/zz-omp-profiles.fish`, which sorts after the aliases omp writes to `conf.d/omp-profiles.fish` so every shell, interactive or not, gets the override) call it with `~/.config/op/o.env` and `~/.config/op/cubbit.env`; keep the personal Anthropic key out of the cubbit file. New secret: add a line there, or `opx -f FILE cmd`. Never write a resolved value into the repo, `.env` files or `models.yml`.
- `gitconfig` and `tag-ssh/ssh/config` are personal (identity, key names). Don't generalise them.

## omp

- `omp/` is not linked; `omp/setup-profiles.sh` (called by `hooks/post-up`) creates the `cubbit` and `o` profiles under `~/.omp/profiles/`. It is idempotent. It never touches the default profile `~/.omp/agent`.
- `omp/cubbit-harness` is a **private** submodule (`cubbit/harness`). Never edit it and never push personal files into it: anything personal goes in `omp/personal/`, which setup copies into the profiles.
- `omp/personal/honcho/` is the Honcho second-brain config (`mcp.json`, recorder extension) seeded into both profiles. A profile with `extensions/brain.ts` (from `brain install`, `frapposelli/infra`) doesn't get the recorder: `brain` replaces it, and both would store everything twice. The extension's peer name comes from its install path (`omp-<profile>`); keep it self-contained, it imports omp internals and can break on upgrades.
- Machine-local examples live in `omp/machines/<name>/*.example` and are only applied with `setup-profiles.sh --machine <name>`.
- Profile files omp writes at runtime (`config.yml`, `mcp.json`) are copied once, not linked, so runtime changes don't dirty the repo.

## Checking a change

- Fish: `fish -n <file>`. Shell: `bash -n` / `shellcheck`. Setup script: `BUN_BE_BUN=1 omp build omp/setup-profiles.ts --no-bundle --outfile /tmp/x.js`.
- What rcm would link: `lsrc` (about 20 files, under a second). Apply: `rcup -K`.
- Shell startup: `time fish -i -c exit` should stay near 0.06 s; `time fish -c exit` likewise. Check PATH precedence in a clean shell: `env -i HOME=$HOME PATH=/usr/bin:/bin fish -c 'command -s node ruby'` must show mise's, not Homebrew's.
- Don't test by editing the live `~/.config` or `~/.omp` when a throwaway `HOME=$(mktemp -d)` with its own `RCRC` will do.

## Commits

Short lowercase subject, no trailing period, body bullets for the why. One logical change per commit; keep user edits you didn't make out of your commits.
