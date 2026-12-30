# Shared local versus cloud models
Choose **Local model (Ollama)** or **Cloud API (OpenRouter)** in each agent's settings. Local mode shares the same Ollama endpoint across agents. Cloud mode references an encrypted company secret as OPENROUTER_API_KEY, or uses the server environment. The two model selections persist during switching. The encrypted cloud secret reference is stored dormantly while local mode is active, so local execution does not resolve or depend on it. A legacy raw key is not copied; seal it as a company secret before switching. No automatic paid fallback or unapproved cloud transfer occurs. Agent roles, prompts, permissions and tasks remain separate.

Qwen3-VL 8B failed an actual smoke test with a host-buffer allocation error on this 6GB laptop. New local default: qwen3-vl:2b; benchmark before using it for a team. If smaller models are needed, pull qwen3-vl:2b or qwen3-vl:4b with sufficient space. Newly created Qwen3-VL agents use a short 2048-token context. Test a disposable task and set a budget before enabling runs. This adapter is prompt-guided; real vision input and native tool execution still require integrated validation.

To connect a paid model, select an existing company secret or save an encrypted key; do not put keys into code or Git. Selecting a secret replaces the legacy inline field when the agent is saved. Existing agents have not been mass-reconfigured.

## Existing signed-in coding agents
Codex and Claude Code remain first-party adapters. Antigravity / Coding CLI is now selectable; install official agy CLI and sign in separately, run agy models to select a model. The preset uses the CLI default permission behavior (no explicit unsupported mode flag), sandbox, JSON output and a five-minute timeout. It does not copy cached credentials or bypass authorization. Unsupported CLI installations remain visibly unresolvable. A successful response is not proof a task was completed; review evidence and permissions.

Reference: https://antigravity.google/docs/cli/headless/

## Verification
Run the dependency-free synthetic checks with Node 24:
    node scripts/test-model-connections.mjs
The code paths do not make any network, paid API or external agent calls in this test. Full board build requires the original pnpm workspace dependency links; if absent, restore dependencies before running full typecheck and browser tests. This change does not install Antigravity CLI or sign in to an account.

## Windows smoke test (2026-12-30)
- Official Ollama 0.34.4 was started on loopback with a single parallel worker; both Qwen3-VL 8B and newly downloaded 2B are listed. The 2B pull verified its SHA-256 digest (1.89 GB). No other models were removed.
- Direct 8B prompt: HTTP 500 during startup allocating a CUDA-host buffer (~2.99 GB).
- Direct 2B prompt: HTTP 500; minimal 512-token retry also failed to allocate a CPU buffer (~1.04 GB). No text, vision inference or native tool execution was successful. At inspection time the machine had about 2.1 GiB available RAM, about 2.8 GB free on C:, and about 5.9 GB reported GPU memory free. Do not enable local agent heartbeats yet; free system resources then retry. Do not silently fall back to paid cloud inference.
- Local model listing and loopback connection worked; Engine G paper audit API remained ready. No paid cloud calls, no new provider credential, no actual external CLI agent run, and no Git push.
- Model-profile switch, cloud secret reference (including dormant/restore/remove), CLI preset and mocked result parser checks pass. TypeScript syntax checked. Full UI typecheck is blocked by missing existing checkout dependency links including React and workspace packages; no production build or browser validation claimed. Antigravity desktop installation exists, but `agy` official CLI executable was not found. Sign-in and end-to-end CLI run remain to be verified.


Local smoke test (2026-12-30 UTC): Qwen3-VL 2B returned OK and correctly identified colored shapes plus an equation; 8B still failed host allocation. Antigravity official agy 1.6.6 installed, login status returned 0, and a sandboxed synthetic prompt through gemini-4-hydrogen-low returned SUCCESS/OK. The previous --mode default argument was unsupported and has been removed. Full Clip agent execution remains unverified.
