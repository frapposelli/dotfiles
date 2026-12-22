# syntax=docker/dockerfile:1
# The omp sandbox image: omp with the `o` profile's models and plugins, and no host credentials. `osb build` builds it
# with ~/.dotfiles/omp as the context, so the plugin catalogs can be copied in, and pins omp to the host's version.
FROM debian:trixie-slim

RUN apt-get update \
	&& apt-get install -y --no-install-recommends \
		ca-certificates curl openssl git ripgrep fd-find jq less procps tini ncurses-term \
		build-essential python3 python3-pip python3-venv nodejs npm \
	&& rm -rf /var/lib/apt/lists/* \
	&& ln -s /usr/bin/fdfind /usr/local/bin/fd

ARG OMP_VERSION
LABEL osb.omp-version="${OMP_VERSION}"
RUN test -n "$OMP_VERSION" \
	&& curl -fsSL https://omp.sh/install -o /tmp/omp-install.sh \
	&& PI_INSTALL_DIR=/usr/local/bin sh /tmp/omp-install.sh --binary --ref "v${OMP_VERSION}" \
	&& rm /tmp/omp-install.sh \
	&& omp --version

# The agent runs unprivileged. /work holds the repository clone and the session files (one volume per repository).
RUN useradd --create-home --uid 1000 --shell /bin/bash agent \
	&& install -d -o agent -g agent /work

# Root-owned and read-only for the agent: the marketplaces the plugins below install from.
COPY cubbit-harness /opt/osb/catalogs/cubbit-harness
COPY personal /opt/osb/catalogs/personal

USER agent
COPY --chown=agent:agent sandbox/agent/ /home/agent/.omp/agent/
# The `o` profile's plugins, minus autorouter (off in `o`, and it needs the Mimir key).
ARG PLUGINS="cubbit-core@cubbit loop-goal@cubbit autoresearch@cubbit agent-skills@cubbit fabio-review@fabio"
RUN omp plugin marketplace add /opt/osb/catalogs/cubbit-harness \
	&& omp plugin marketplace add /opt/osb/catalogs/personal \
	&& for p in $PLUGINS; do omp plugin install "$p"; done

WORKDIR /work
ENTRYPOINT ["tini", "--"]
CMD ["omp"]
