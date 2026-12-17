# Interactive shells only: environment and PATH are in conf.d/00-env.fish.

if command -q pyenv; status is-login; and pyenv init --path | source; end

status is-interactive; or return

# ssh-agent: start the shared one (00-env.fish sets the socket) unless it already answers. ssh-add -l exits 2 when it
# can't reach an agent; two shells racing is harmless, the loser's ssh-agent -a fails on the taken socket.
# The askpass is set for the agent only (it has no tty, and verify-required -sk keys need the FIDO PIN on every
# signature); ssh in a terminal keeps prompting on the tty.
if test "$SSH_AUTH_SOCK" = "$HOME/.ssh/agent.sock"
	ssh-add -l >/dev/null 2>&1
	if test $status -eq 2
		rm -f $SSH_AUTH_SOCK
		env SSH_ASKPASS=$HOME/.local/bin/ssh-askpass-mac SSH_ASKPASS_REQUIRE=force ssh-agent -a $SSH_AUTH_SOCK >/dev/null
	end
end

set -g fish_key_bindings fish_vi_key_bindings
set -g fish_bind_mode insert
bind -M insert \cg forget

# bobthefish (installed by fisher, see fish_plugins)
set -g theme_title_display_process yes
set -g theme_title_display_path yes
set -g theme_title_display_user yes
set -g theme_title_use_abbreviated_path yes
set -g theme_display_ruby no
set -g theme_display_virtualenv yes
set -g theme_display_vagrant no
set -g theme_display_vi no
set -g theme_display_k8s_context yes
set -g theme_display_user ssh
set -g theme_display_jobs_verbose yes
set -g theme_display_hostname ssh
set -g theme_show_exit_status yes
set -g theme_git_worktree_support no
set -g theme_display_git yes
set -g theme_display_git_dirty yes
set -g theme_display_git_untracked yes
set -g theme_display_git_ahead_verbose yes
set -g theme_display_git_dirty_verbose yes
set -g theme_display_git_master_branch yes
set -g theme_display_date yes
set -g theme_display_cmd_duration yes
set -g theme_powerline_fonts yes
set -g theme_nerd_fonts yes
set -g theme_color_scheme dark
set -g theme_newline_cursor no

# omp profiles with their API keys from 1Password (see opx). omp's own aliases in conf.d/omp-profiles.fish (written by
# `omp --alias`, machine-local) run before this file, so these definitions win. Per-profile reference files, so a
# personal Anthropic key never reaches the work profile: ~/.config/op/o.env and ~/.config/op/cubbit.env.
function o --wraps omp --description 'OMP profile o, secrets from 1Password'
	opx -f ~/.config/op/o.env omp --profile=o $argv
end
function omc --wraps omp --description 'OMP profile cubbit, secrets from 1Password'
	opx -f ~/.config/op/cubbit.env omp --profile=cubbit $argv
end

alias ccat="pygmentize -O style=monokai -f console256 -g"
alias k=kubectl
alias g=git
alias d=docker

if command -q asdf; source (brew --prefix asdf)/asdf.fish; end
if command -q goenv; source (goenv init -|psub); end
if command -q swiftenv; source (swiftenv init -|psub); end

# Defined here, not in functions/: bobthefish ships its own fish_greeting.fish, which fisher installs next to ours.
function fish_greeting
	if command -q toilet; toilet -f future (hostname); end
end
