# Machine: invidia (RTX 4090 24 GB) — local inference stack

## Main model server (port 8080) — Qwen4
- Model: Qwen4-35B-A3B UD-Q4_K_XL (MoE, ~3B active, 41 layers), served by llama.cpp v1.1.1 (b12977) — the first build with Qwen4 support.
- systemd: `llama-server-qwen4.service` → `/home/fabio/llama-b12977/llama-server-run.sh`; args in `/home/fabio/.config/llama-server/server-args-qwen4` (wrapper strips `#` comments and blank lines; edit that file, then `sudo systemctl restart llama-server-qwen4`).
- Files: `/home/fabio/models/Qwen4-35B-A3B/UD-Q4_K_XL/` (2 gguf shards) + `MTP/mtp-Qwen4-35B-A3B-Q8_0.gguf` (speculative draft).
- Config: `-c 130000`, `-ngl auto` (`--fit` fills the 24 GB card; q4_0 KV ≈ 5.5 GB), MTP spec decode (`-md`, `--spec-type draft-mtp`, `--spec-draft-n-max 4`, `--spec-draft-p-min 0.7`), KV `-ctk/-ctv q4_0`. Observed ~98 tok/s decode, ~235 tok/s prefill.
- API key: first line of `/home/fabio/.config/llama-server/api-keys.txt`.
- Qwen4 quirks: reasoning is ON by default — small `max_tokens` yields empty `content` (all budget goes to `reasoning_content`). Disable with `"chat_template_kwargs": {"enable_thinking": false}` or lower `reasoning_effort`; template accepts only `low|high|xhigh` — `medium` returns HTTP 400. Requires llama.cpp ≥ v1.1.1. Multimodal possible via `--mmproj` (not configured).
- `-ngl` in b12977 accepts `auto|all|<exact N>` only — a literal `9999` means "all layers" and OOMs (36 GB model > 24 GB VRAM); it also disables `--fit`.

## Old stack (on disk, NOT running)
- Qwen3.8-27B-UD-Q4_K_XL, binary dir `/home/fabio/llama-b11222/`, args `/home/fabio/.config/llama-server/server-args`, unit `llama-server.service` (disabled at boot). Rollback = re-enable it and stop qwen4.
- Never run both: 21 GB + 5.5 GB KV > 24 GB VRAM.

## Other services
- `llama-embed.service` (port 8081, Qwen3-Embedding-0.6B, CPU-only) serves Honcho — never touch or stop it.
- Honcho itself runs elsewhere (not reachable from this host).

## Environment gotchas
- `nvidia-smi` is broken (kernel module 615.71.09 vs userspace libcuda 620.70.10 mismatch). Check the GPU with `llama-server --list-devices` instead.
- No passwordless sudo (`fabio` is in `sudo` group but `sudo -n` fails) — user runs all `sudo systemctl …` commands; edit files under `/home/fabio` and hand over exact commands.
