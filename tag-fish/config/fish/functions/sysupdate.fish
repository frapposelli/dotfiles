function sysupdate
  if command -q toilet; toilet -f pagga "sysupdate"; end
  sudo -v
  if command -q git; and test -d $HOME/.dotfiles
	if command -q toilet
		toilet -f wideterm "* updating dotfiles"
	end
	cd $HOME/.dotfiles
	git pull
	# git pull leaves submodules alone: bring the cubbit/harness checkout to the commit the dotfiles pin (a fast-forward;
	# a checkout already past it stays put). The repository is private, so gh's credentials when gh is there.
	if test -e omp/cubbit-harness/.git
		set -l creds
		command -q gh; and set creds -c credential.helper= -c 'credential.helper=!gh auth git-credential'
		git $creds submodule update --merge -- omp/cubbit-harness
	end
	if command -q omp
		if command -q toilet
			toilet -f wideterm "* updating omp"
		end
		omp update
	end
	# rcup's post-up hook reruns omp/setup-profiles.sh: the cubbit and o profiles, their plugins and the MCP approvals.
	if command -q rcup
		rcup
	end
	cd -
  end
  if command -q brew
	if command -q toilet
		toilet -f wideterm "* updating homebrew"
	end
	brew bundle --global -q
	brew update -q
	brew upgrade -g -q
	brew cleanup -q --prune=all --scrub
  end
  if command -q fisher
	fisher update
  end
  if command -q mise
	mise upgrade
  end
end

function sysupdate_and_die
  sysupdate
  if command -q toilet; toilet -f pagga "shutting down system"; end
  graceful_shutdown
end

function graceful_shutdown
  sudo shutdown -h +5 &
  osascript -e 'tell application "System Events" to shut down'
end
