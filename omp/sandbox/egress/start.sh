#!/bin/sh
# Two jobs: forward :4000 to the host's auth gateway (the only host port the sandbox can reach), and proxy HTTP(S) to the
# hosts in the allowlist. Exits when either one stops, so Docker's restart policy brings both back.
set -eu
socat TCP-LISTEN:4000,fork,reuseaddr "TCP:host.docker.internal:${GATEWAY_PORT:-4000}" &
forward=$!
tinyproxy -d -c /etc/tinyproxy/tinyproxy.conf &
proxy=$!
while kill -0 "$forward" 2>/dev/null && kill -0 "$proxy" 2>/dev/null; do sleep 5; done
exit 1
