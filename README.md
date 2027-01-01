# my .dotfiles

What I use on my machine, managed with [thoughtbot/rcm](https://github.com/thoughtbot/rcm). Look around, borrow what's useful, fork it if you like; I don't take PRs.

These are personal and macOS (Apple silicon) first. Read before running anything: the setup script uses `sudo`, changes your login shell to fish and installs a lot of Homebrew packages. Files that are mine alone (`gitconfig`, `tag-ssh/`, the signing key it expects) should be replaced, not reused.

## Quickstart (macOS)

```sh
curl -fsSL https://raw.githubusercontent.com/frapposelli/dotfiles/master/setup/mac.sh | bash
```

[`setup/mac.sh`](setup/mac.sh) installs Homebrew, fish and rcm, clones this repo to `~/.dotfiles`, runs `rcup`, installs [`tag-mac/Brewfile`](tag-mac/Brewfile), the fish plugins in `fish_plugins` (bobthefish; fisher itself comes from the Brewfile) and the tool versions in `tag-fish/config/mise/config.toml` (mise: node, ruby). Read it first.

### Manual install

```sh
brew install rcm
git clone https://github.com/frapposelli/dotfiles ~/.dotfiles
env RCRC=$HOME/.dotfiles/rcrc rcup      # first run only: ~/.rcrc doesn't exist yet
```

### Day to day

| Command | Does |
| --- | --- |
| `rcup` | Link everything again (after `git pull` or adding a file). Also runs `hooks/post-up`. |
| `rcdn` | Remove the links. It removes `~/.rcrc` too, so bring it back with `env RCRC=$HOME/.dotfiles/rcrc rcup`; a bare `rcup` would skip every tagged directory. |
| `lsrc` | List what would be linked. |
| `sysupdate` | Fish function: `git pull` (with the cubbit harness submodule moved to its pinned commit), `omp update`, `rcup` (which reruns the omp profile setup), `brew bundle`, upgrade, cleanup, `fisher update`, `mise upgrade`. |

## Layout

rcm links `tag-<name>/` only when `<name>` is in `TAGS` ([`rcrc`](rcrc)); files in the repo root are always linked. A file's name maps to `~/.<name>`, so `tag-fish/config/fish/config.fish` becomes `~/.config/fish/config.fish`. rcm skips names that start with a dot, so nothing here is dot-prefixed.

| Path | Contents |
| --- | --- |
| `tag-fish/` | fish config (`conf.d/00-env.fish`: environment and PATH for every shell, `config.fish`: interactive only), functions (`sysupdate`, `forget`, `ta`), `fish_plugins` for [fisher](https://github.com/jorgebucaran/fisher), and the global [mise](https://mise.jdx.dev) config |
| `tag-mac/` | `Brewfile`, `macos` defaults script, WezTerm and iTerm2 config |
| `tag-ssh/` | `~/.ssh/config`. Mine: hosts and key names are specific to my machines |
| `tag-tmux/`, `tigrc` | tmux and tig |
| `gitconfig`, `gitignore_global` | Git. Needs `delta`, `git-lfs`, `gh`, an SSH signing key and `~/.stCommitMsg` (not included); remove the `-S` from the `ci`, `cm`, `cma`, `ca` aliases if you don't sign |
| `rcrc` | rcm config: tags and excludes |
| `setup/` | Not linked. `mac.sh` (bootstrap), `dock.sh` (back up/apply the Dock from `dock-config.yml`), `detect-mac-type.sh` |
| `hooks/` | rcm hooks. `post-up` sets up the omp profiles, `pre-down` removes the `o` alias |
| `omp/` | [omp](https://omp.sh) coding agent config, see below |

Machine-specific or machine-written files are deliberately not tracked: `~/.config/fish/fish_variables`, `~/.stCommitMsg`, anything under `~/.ssh` besides the config, and `~/.config/fish/local.fish` (machine-local PATH and environment, sourced by `conf.d/00-env.fish`; the place for lines that tool installers want to append to a shell rc) and `~/.config/op/*.env` (1Password references, see below).

### Secrets from 1Password

`opx [-f FILE] cmd [args]` (fish function) runs `cmd` with secrets read through the [1Password CLI](https://developer.1password.com/docs/cli/). `FILE` (default `~/.config/op/env`, not tracked) holds one `NAME=op://vault/item/field` per line (`#` comments allowed). Each reference is resolved with `op read` and exported to that command only: nothing goes to disk or into the calling shell. A variable already set in the environment wins; a missing file, missing `op` or unresolvable reference prints a warning and runs the command without that variable. Needs `op` signed in (1Password app > Settings > Developer > integrate with the CLI, then Touch ID on first use).

`o` and `omc` (the omp profiles, overriding omp's own aliases from `conf.d/omp-profiles.fish` with `conf.d/zz-omp-profiles.fish`; the `zz-` prefix makes the override sort last so non-interactive shells get it too) use `~/.config/op/o.env` and `~/.config/op/cubbit.env`, so the Anthropic key (`ANTHROPIC_API_KEY`) and the Mimir key (`CUBBIT_API_KEY`) never mix. A key exported in the shell beats the cubbit profile's stored `.env` one.

### Run `macos` by hand

`tag-mac/macos` (linked to `~/.macos`, after [mathiasbynens/dotfiles](https://mths.be/macos)) changes system defaults and uses `sudo`. Nothing runs it automatically: review it, then `sh ~/.macos`.

## omp (coding agent)

`omp/` is not linked by rcm (see `EXCLUDES`); `rcup` calls its setup through `hooks/post-up`.

- **`omp/cubbit-harness`**: git submodule of the private `cubbit/harness`. Without access it can't be fetched; setup then skips the profiles. With access: `git submodule update --init`. Update it with `git -C omp/cubbit-harness pull --ff-only`, `sh omp/setup-profiles.sh`, then commit the new pointer; `sysupdate` on the other machines then moves their checkout to it and reruns the setup.
- **`omp/machines/`**: machine-local files, never applied by `rcup`. `sh omp/setup-profiles.sh --machine <name>` copies `machines/<name>/*.example` once into each profile (`AGENTS.md` everywhere, `models.yml` only into `o`, in place of the personal one; cubbit's belongs to the harness). `invidia/` is the inference box's own `AGENTS.md`; `remote/` has the Tailscale provider and the `machine.yml` overlay for other machines. Edit your copies.
- **`omp/setup-profiles.sh`**: creates two isolated profiles, the `o` shell alias and the `~/.local/bin/osb` link.
  - `cubbit`: upstream installer, untouched, plus the personal plugins and MCP approvals.
  - `o`: Anthropic models (Opus 5.6 default at xhigh, Sonnet 5.5 smol, Fable 5.2 advisor, advisor always on), Dana and Zuul through Bifrost on invidia, autorouter disabled, the same plugins as `cubbit`.
- **`omp/personal/`**: my overlay: the `o` profile's config and models, the MCP approvals, and the `fabio-review` plugin (`frapposelli/fabio-review-skill`, pinned).
  - `profiles/o/config.yml`, `autorouter.json` and `models.yml` are copied once into `o`; `--force` replaces them, keeping a backup. `models.yml` points omp's `bifrost` provider at Bifrost on invidia (`http://invidia:9000`, Tailscale MagicDNS) for the two Qwen4 models, Dana (`bifrost/yosai/dana`) and Zuul (`bifrost/yosai/zuul`); the key is a Bifrost virtual key in `BIFROST_API_KEY`: `BIFROST_API_KEY=op://…` in `~/.config/op/o.env` (see [Secrets from 1Password](#secrets-from-1password)), or the key itself in `~/.omp/profiles/o/agent/.env`.
  - `mcp-approvals.yml` lists the agentboard and honcho MCP tools that never ask. Setup adds the missing ones to `tools.approval` in both profiles' `config.yml`, `--force` included; a tool a profile already lists keeps its policy. Names are exact, so a tool a server adds later needs a line here.
- **`omp/personal/honcho/`**: my [Honcho](https://honcho.dev) second brain, installed into both profiles and never into the upstream harness. `mcp.json` is seeded once; `index.ts` is the `honcho-memory` extension, kept in sync on machines that don't have `brain` yet (the program in `frapposelli/infra` that replaces it, for Claude Code too), which records every exchange under the agent peer `omp-<profile>` (`omp-o`, `omp-cubbit`). Each profile needs a one-time OAuth login: start it, then `/mcp` and authenticate `honcho`. Until then nothing is recorded. The extension also draws a status glyph in the status bar, right after the `π-<profile>` brand: green when Honcho answers, yellow while writing, red `login` when the sign-in is missing and red `!` on any other failure, with the count of exchanges recorded this session. `statusline.yml` is the default status line plus the `status` segment, appended to a profile's `config.yml` unless it already has a `statusLine`.
- `o` has its own login: run `o`, then `/login`, or put `ANTHROPIC_API_KEY=op://…` in `~/.config/op/o.env` (see [Secrets from 1Password](#secrets-from-1password)). omp ranks a stored OAuth or `/login` credential above the environment variable, so the 1Password key is used only after `/logout`.
- **`omp/sandbox/`**: `osb`, the `o` setup in a Docker sandbox for models I don't trust with the machine. It works on a clone of the current repository, the Anthropic key stays on the host behind an auth gateway, and network access goes through an allowlist proxy. See [`omp/sandbox/README.md`](omp/sandbox/README.md).

## Forking notes

- Replace the identity and keys in `gitconfig` and `tag-ssh/ssh/config`; the latter uses `StrictHostKeyChecking accept-new` (new hosts are trusted on first use, a changed key is refused: `ssh-keygen -R <host>` after a rebuild).
- `tag-fish/config/fish/config.fish` assumes Homebrew and mise (node and ruby versions are in `tag-fish/config/mise/config.toml`); other tools are guarded with `command -q`.
- The Brewfile is everything I have installed, including things you won't want.

## License

[MIT](LICENSE) for what I wrote; vendored code keeps its own license.
