function sysupdate
  if command -q toilet; toilet -f pagga "sysupdate"; end
  sudo -v
  if command -q git; and test -d $HOME/.dotfiles
	if command -q toilet
		toilet -f wideterm "* updating dotfiles"
	end
	cd $HOME/.dotfiles
	git pull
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
