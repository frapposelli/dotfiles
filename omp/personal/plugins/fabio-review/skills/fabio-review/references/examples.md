# Real comments by @frapposelli, grouped by situation

Verbatim (typos kept out only where they'd mislead). Use them to calibrate length and tone, not as copy-paste templates.

## Clean approval
- `LGTM 👍`
- `LGTM, thanks!`
- `Looks great, thanks for the PR`
- `awesome! :shipit:`
- `LGTM 🐑 🇮🇹`
- `Nice cleanup` / `/lgtm` / `/approve` / `🐑 🇮🇹`
- `LGTM 🐑🇮🇹 — Nice job on the refactor and awesome UX improvements for \`govc\` 👍`
- `` `−2,545,625` :+1: `` / `/lgtm` / `/approve` (huge deletion PR)
- `These are the best PRs! 😍` (net-negative diff)
- `sneaky little 🐛` / `/lgtm` / `/approve`
- `Reasonable workaround, LGTM`
- `Don't think there are any drawbacks in implementing this, even though it shouldn't be necessary.`

## Approval with conditions
- `LGTM once squashed`
- `little nit but LGTM`
- `Besides that comment, LGTM`
- `/lgtm` — `will approve once the headers are in place 👍`
- `/lgtm` — `I'll approve once the comment is addressed`
- `LGTM, \`fileserver.port\` needs to be specified in the OVF XML as well, please file an issue so we can address in sprint 6`
- `code is LGTM, but I'll follow up in the issue to better understand the use case.`

## Review summary lines
- `Just minor nits, everything else looks good 👍` + `Please squash the commits unless there's a specific commit/s you want to keep separated`
- `A few nits and a couple of lint fixes but generally looks great 👍`
- `just one minor misspelling, everything else LGTM`
- `See comments, everything else LGTM 👍`
- `Super minor nit, everything else is cool` / `/approve`
- `did a quick first pass on the docs, awesome PR @dvonthenen`
- `PR looks good to me, only question is around scoping the k8s.io/kubernetes import to just kubeadm (if that's even a concern).`
- `See suggestions to remove offending trailing whitespace`
- `sorry, very minor nit but it's to keep consistency`

## Inline questions
- `why \`python2\`?`
- `is this endian safe?`
- `what's the purpose of this target?`
- `leftover?` / `leftover comment?`
- `any idea why \`ipnet.IP.IsLoopback()\` is not behaving correctly here?`
- `isn't this setting insecure \`true\` by default?`
- `What are the steps to create/fetch this certificate?`
- `is this the default log value? these manifests are the "easy button" way of doing deployment, they should be minimal and not explicit default values`
- `This should work with Windows as well right?` + suggestion block
- `How hot is this code path? from a quick glance looks like it's only called when attaching a new cluster to a manager, but just want to be sure 😄`
- `Do we really want to make this optional?`
- `Are these tests running with \`make test\`?` → `can you test against \`vcsim\`?`

## Inline requests with reasons
- `no need to \`daemon-reload\` here as we're not changing systemd units`
- `Ideally, this should be idempotent, \`ExecStop\` should only run stop, while \`ExecStartPre\` should only run rm`
- `Can you add an \`ExecStartPre\` here to ensure the container is no longer there? that way we're sure every start is a clean slate environment.` + `also, you can omit \`docker.io/\` from the container name`
- `Make this consistent with the other envvar, make them both \`GOVCLOUDAIR_DEBUG\` or \`VCLOUDAIR_DEBUG\``
- `Put those passwords between single quotes \`'\` and remove escape chars.`
- `We shouldn't be asking for vcenter credentials here, we should ask them in the engine installer.`
- `Perhaps we should call this key pair something like \`id_rsa.insecure-capi\` or something similar, to explicitly say that its private key is available on a public forum`
- `Instead of using inline env vars, why not exporting them at the beginning of the example? maybe removing \`GOVC_INSECURE=TRUE\` which is not best practice.`
- `can we parametrize the go version somewhere? it's going to be easier to source it from a known location across all the scripts in the repo.`
- `this needs to be \`.Infof\` or it will not pass lint`
- `this also needs a comment`
- `Just a nit, I like using printf style formatting instead of appending variables, it would make it consistent with the rest of the code.`
- `nit: should this method be named differently? not a big fan of unexported methods sharing the same name with an exported one`
- `Looks like this would break existing Photon installs that rely on the old naming scheme, can you make a conditional check to preserve the old behavior?`
- `we should really change \`virtualcenter\` to \`vcenter\` as well, the Virtual Center name has been deprecated 10 years ago. Obviously keeping backward compatibility with the old property name 😄`
- `\`latest\` should be the latest tagged version, and should be the one referenced in the manifest. \`ci\` or \`<sha id>\` should be the latest build from master, available for people to use but not reference in the examples.`
- `I would definitely favor exponential backoff in this instance, …`
- `Maybe make this error message more specific to the condition, like "VM was deleted by an external entity, recreating"`
- `make sure there is a high priority ticket for this, all macs are arm64 now`

## Nits
- `remove || uncomment`
- `s/complaint/compliant`
- `` `/s/Startng/Starting/` ``
- `s/GCM/CAPV?`
- `nit: terse` + ```` ```go if err := APICheck(api); err != nil { ``` ````
- `maybe \`checkAPI\`?`
- `maybe make this \`.V(4)\`?`
- `disclaimer: I'm nit picking here... I would suggest to use \`switch\` instead of \`if-else\` chains, they're easier to read and more idiomatic.` → next one: `Same as above`
- `this is a nit more than anything, but I really dislike \`else if\` statements in go 😄, can you make this a \`switch\`?` → `same as above 🙂`
- `disclaimer: I'm a non-native speaker — Is \`setting\` really needed in this sentence? I've always seen the form "get you up and running"`
- `Could be useful to print out the dir name.` + suggestion block

## Pushback
- `I'm not ok with the PR as syncing time with tools is not the best way to go, and syncing with that every second will just put unnecessary pressure on the host and guest, let's keep the time sync with ntp.`
- `In general I'm against this change, the virtual hardware is fundamentally tied to the OS install, and validating it should be a concern of \`image-builder\` and not of Cluster API. While it's generally safe to upgrade from one version to another, there have been many instances where a vHW upgrade breaks the OS install because of a change in the underlying hardware and steps in the OS have the be performed prior to upgrading vHW.`
- `This is not how it should be handled, it should be set within the \`restart_policy\` of the docker compose files. ref: https://docs.docker.com/compose/compose-file/#restartpolicy`
- `I don't think \`boot2docker\` should do that, mounting a specific share should be the business of other tools consuming b2d (like \`docker-machine\`). @tianon thoughts?`
- `No need to split it in three files, just incorporate everything in a single script that starts docker, pulls the container and stops docker.`
- `I encourage this change, but I **strongly** recommend to make the default \`true\` 😄`
- `@dvonthenen I agree with the sentiment here, but right now the default behavior for unmanaged properties in the config file is to panic, and this is not ideal for many that are transferring their old configurations over.`
- `Agree, if keeping plaintext credentials in memory is a problem let's file an issue for that. Encoding to base64 is not helping in this case.`
- `Should we consider the Kubernetes deprecation policy for this? …`

## Conceding
- `fair enough, resolving`
- `You're absolutely right :) I was confused by the original use of base64 in \`vcp.conf\`, what you say makes absolute sense.`
- `Sorry, my mistake, pester is not applicable here as we're not making the http call ourselves, still my recommendation still stands, we could be using a backoff package like https://github.com/jpillora/backoff that can be reused in the codebase and tweaked if we see fit.`
- `I'm not against changing it to \`ENTRYPOINT\` as this would remove the need to specify a full path to the binary in the yaml file, and I see that as a desirable change 😄`
- `ah cool, thanks!` / `👍` (to close a resolved thread)

## Process
- `Please rebase the PR 🙏`
- `Can you please squash your commits?` → `Perfect! thank you!`
- `thanks @carlpett, do you mind adding a test for this?`
- `@artw looking good! can you please amend the README as well?`
- `Is there anything that should be amended in \`docs/quickstart.md\` for this change? @sflxn`
- `whops, just realized this was sent against \`master\`, can you please resend this against \`develop\` ?`
- `@mooncak thanks for this PR, can you please coalesce all the changes you're planning to make in a single PR/commit? this would help with the management burden 👍 .`
- `I'm going to /hold this PR, while you guys discuss, we want to make sure we end up with a working situation in 1.12. Feel free to cancel the hold once consensus is reached.`
- `/lgtm` `/approve` — `holding for @andrewsykim PTAL:` `/hold`
- `merging manually as e2e fail is unrelated to PR`
- `Looks like a problem in the CI env, most tests are green so I'm confident in merging as is.`

## Deferring / limits
- `Not an expert in CSI but /lgtm — I'll defer the approval to someone else`
- `The approach is sane, I don't have the necessary Windows knowledge to validate the UUID retrieval method but /lgtm`
- `Hui PTAL, I'm not an authority on the testing harness.`
