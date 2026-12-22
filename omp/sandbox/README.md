# osb: omp in a Docker sandbox

`osb` runs omp inside a Docker container. Use it for models you don't trust with your machine. omp runs inside the box, together with every tool call, `eval` kernel, plugin and LSP. The box only has the following:

- **Files:** a clone of the current repository's committed state in a Docker volume. It has no access to the host's files, `~/.ssh`, `gh` or the Docker socket.
- **Credentials:** a client token that the host's auth gateway accepts only for `anthropic/*` models. The Anthropic key itself stays on the host.
- **Network:** an internal Docker network whose only exit is the `osb-egress` container. That container does two things:
  - It forwards `egress:4000` to the auth gateway on the host. That is the only host port the box can reach.
  - It proxies HTTP(S) to the hosts in [`egress/allowlist`](egress/allowlist): GitHub (read-only) and the npm, PyPI, Go and crates registries.

```
sandbox (osb-internal, no route out) ──> osb-egress ──> host 127.0.0.1:4000 (auth-gateway) ──> broker ──> Anthropic
                                                    └─> allowlisted hosts
```

## Use

```sh
osb                  # omp on this repository's sandbox; omp's own arguments work (osb -c, osb -p "…")
osb shell            # bash in the same sandbox
osb fetch            # sandbox branches -> refs/remotes/sandbox/* in this repository
osb refresh          # this repository's branches -> refs/remotes/host/* in the sandbox
osb reset            # delete this repository's sandbox (clone and sessions)
osb build            # rebuild the images (run after an omp update; osb warns when the versions differ)
osb start | status | stop
```

The first `osb` in a repository clones its committed branches and tags into `osb-work-<name>-<hash>` and checks out your current branch; uncommitted changes stay on the host. Sessions live in the same volume, so `osb -c` continues the last one. To review the box's work, run `osb fetch`, then `git log -p HEAD..sandbox/<branch>` and merge, cherry-pick or push from your own checkout. The box has no credentials to push itself.

Git data crosses the boundary only as bundles, built and read by containers without network. Never run git, direnv, npm or an omp session inside the sandbox's clone on the host. A clone the box has written to can carry `core.fsmonitor`, hooks or filter drivers that would run on the host the moment git touched it.

## Credentials

`osb` starts two services on the host when they are down. Both bind to loopback only and log to `~/Library/Logs/osb/`:

- an `omp auth-broker` on `127.0.0.1:8765`
- an `omp auth-gateway` on `127.0.0.1:4000`

They run under their own omp profile, `osb`. The broker's store holds only the keys loaded from `~/.config/op/o.env` (override with `OSB_OP_ENV`) through 1Password, so the first start may ask for Touch ID. Without `op` the keys come from the shell's environment. The broker's store is deleted on `osb stop` and before every broker start, so the keys stay on disk only while the broker runs. Keys load only when the broker starts: after editing `o.env` or rotating a key, run `osb stop`.

The client token is in `~/.omp/profiles/osb/sandbox/client.token`. `clients.json` next to it limits that token to its models, and the gateway re-reads the file every 10 s. To give the box other models, add them to `models` there. Each new provider also needs its key in `o.env` and an override like the one in [`agent/models.yml`](agent/models.yml). The gateway ignores `models.yml` providers, so self-hosted endpoints (invidia) can't go through it.

## Inside the box

The image is Debian with git, ripgrep, fd, jq, build-essential, Python 3 and Node. omp is pinned to the host's version and runs as the unprivileged `agent` user with all capabilities dropped. It has the `o` profile's models and plugins, except autorouter. Honcho is off, and so are cubbit-core's GitHub and Atlassian MCP servers, which have no credentials in the box. Each container starts from the image and keeps nothing besides the volume, so settings changed in a session last only for that session. Change them in [`agent/config.yml`](agent/config.yml) and rebuild. Add toolchains in the [`Dockerfile`](Dockerfile).

Every allowlisted host is a possible way for data to leave the box. `docker logs osb-egress` shows refused hosts. Add a host to the allowlist, then run `osb stop`; the next `osb` restarts the proxy with the new list. Web search and fetches outside the list fail.

Docker's detach keys are moved to `Ctrl-^ Ctrl-^`, so omp keeps `Ctrl-P`. Image paste from the clipboard, `open`, desktop notifications and computer use don't reach the host.
