#!/usr/bin/env bash
OFFLINEIMAP_BIN=$(which offlineimap)

if ! pgrep -l -f davmail.DavGateway; then
        echo "DavMail not running, opening DavMail"
	JAVA_HOME=$(/usr/libexec/java_home -v 1.8) open -a DavMail.app
	sleep 10
fi

"${OFFLINEIMAP_BIN}" -u basic

# Closing DavMail every single time as it leaks memory
echo "Shutting down DavMail"
osascript -e 'quit app "DavMail"'
