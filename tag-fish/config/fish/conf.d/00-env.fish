# Environment and PATH for every fish, including the non-interactive ones that scripts and coding agents start: cheap,
# no side effects. conf.d runs in filename order across all conf.d directories, so this "00-" file lands before
# Homebrew's vendor snippets (mise-activate.fish, direnv.fish). mise then puts its tool paths in front of the Homebrew
# ones for scripts and agents too, which get no prompt hook to fix the order later.
# Tool versions: ~/.config/mise/config.toml (tag-fish/config/mise/config.toml).

set -gx COLORTERM truecolor
set -gx EDITOR nvim
set -gx LANG en_US.UTF-8    # Adjust this to your language!
set -gx LC_ALL en_US.UTF-8  # Adjust this to your locale!
set -gx VIRTUAL_ENV_DISABLE_PROMPT true
set -gx GOPATH $HOME/Development/goworkspace
set -gx HOMEBREW_AUTO_UPDATE_SECS 86400
set -gx HOMEBREW_CASK_OPTS --appdir=/Applications
set -gx DOCKER_BUILDKIT 1
set -gx COMPOSE_DOCKER_CLI_BUILD 1

# One ssh-agent for every shell, on a fixed socket (started by config.fish). The PATH one is Homebrew's OpenSSH, which
# has FIDO support, so it can hold the -sk keys that `git commit -S` signs with; launchd's agent is not relied on for
# that. Not over ssh, where the forwarded agent is the one to use.
if test (uname) = Darwin; and not set -q SSH_CONNECTION
	set -gx SSH_AUTH_SOCK $HOME/.ssh/agent.sock
end

# fish_add_path -g: idempotent and per process. A later call wins over an earlier one; within one call, left to right.
switch (uname)
	case Darwin
		fish_add_path -g /Library/TeX/texbin ~/Development/google-cloud-sdk/bin
		switch (uname -p)
			case arm
				fish_add_path -g /opt/homebrew/sbin /opt/homebrew/bin
				set -g brew_prefix /opt/homebrew
			case i386
				fish_add_path -g /usr/local/sbin /usr/local/bin
				set -g brew_prefix /usr/local
		end
	case Linux
		/home/linuxbrew/.linuxbrew/bin/brew shellenv | source
		set -g brew_prefix /home/linuxbrew/.linuxbrew
end
fish_add_path -g -a $brew_prefix/opt/binutils/bin
set -e brew_prefix
fish_add_path -g ~/.local/bin ~/.bin ~/.scripts $GOPATH/bin

# Machine-local environment and PATH, not tracked: tools whose installers append to a shell rc (LM Studio's lms,
# opencode, ...) belong here, not in this repo. Example:
#   fish_add_path -g -a ~/.lmstudio/bin
#   fish_add_path -g ~/.opencode/bin
if test -f ~/.config/fish/local.fish
	source ~/.config/fish/local.fish
end
