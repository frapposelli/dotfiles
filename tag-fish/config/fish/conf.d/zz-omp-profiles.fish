# omp profiles with their API keys from 1Password (see opx). omp's own aliases in conf.d/omp-profiles.fish (written by
# `omp --alias`, machine-local) sort before this file, so these definitions win. Kept in conf.d rather than config.fish
# so non-interactive shells get them too. Per-profile reference files, so a personal Anthropic key never reaches the work
# profile: ~/.config/op/o.env and ~/.config/op/cubbit.env.
function o --wraps omp --description 'OMP profile o, secrets from 1Password'
	opx -f ~/.config/op/o.env omp --profile=o $argv
end
function omc --wraps omp --description 'OMP profile cubbit, secrets from 1Password'
	opx -f ~/.config/op/cubbit.env omp --profile=cubbit $argv
end
