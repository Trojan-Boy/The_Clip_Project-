# Personal AI readiness and safe local diagnostic

The current Personal AI page supports **board identity**, saved preferences,
company allowlists, run records, and a deterministic local diagnostic. It is not
a general-purpose autonomous browser or desktop operator.

## Check readiness

1. Open **Personal AI** in the selected company. In local trusted mode, the
   existing board session is expected; no second Personal AI sign-in is
   required. In authenticated mode, use the existing board login. This is not a
   provider login.
2. If the Personal AI storage/API is unavailable, inspect and apply the
   repository's reviewed additive migration `0047_personal_operator_tables.sql`
   through the normal migration workflow after backing up the intended database
   and confirming no active runs. This migration creates the six previously
   declared Personal Operator tables; it changes no prior migration or company
   record. Do not run a migration against an unintended instance.
3. Choose **Run local diagnostic demo**. The server normalizes a fixed synthetic
   text fixture and compares it against the exact expected result. A genuine
   run record is immediately persisted with `adapterType: local_demo`, no company
   or session association, final status, timestamps and text summary. Expected
   success marker: `LOCAL_DEMO_OK`. No AI model, prompt supplied by a user, external
   service, browser, device, company data or desktop action is involved.
4. To record a future task, enable the profile, select the intended company
   explicitly, grant company Read permission, and save the queued record. It
   remains queued because a real operator executor is not currently implemented.
   Do not interpret a queued record as work completed.
5. The optional read-only **Check daemon** checks the recognized loopback health
   response. It refuses credentials in the URL, non-loopback hosts and redirects,
   never presents raw provider responses, and distinguishes unavailable and
   unrecognized services. A recognized health response describes advertised
   primitives only, not a successful login, desktop action or screenshot.
   The standalone Windows daemon currently supports mouse move/click and
   screenshot capture; browser DOM, accessibility, keyboard, authenticated
   server-to-daemon session pairing and model execution are not wired here.
   Do not enable desktop control on an unauthenticated daemon.

## API

- `GET /api/personal-operator/profile`, `/permissions`, `/runs`: board-user
  owned records.
- `POST /api/personal-operator/demo`: board-only, accepts an empty body, executes
  the fixed local diagnostic and persists the actual result.
- `POST /api/personal-operator/runs`: existing queue record creation, scoped to
  the selected company and read permission; no runner consumes it.
- `GET /api/personal-operator/daemon/health`: validated, read-only Loopback
  health summary.
- The action/screenshot record routes now verify run ownership and scope, and
  a diagnostic run is immutable.

The demo is deliberately not a substitute for provider authentication or a
model-backed workflow. Company agent adapters (Codex, Antigravity, Ollama, etc.)
have their separate verified adapter and per-agent tool paths.

## Optional fixed local Ollama text diagnostic

**Check local Ollama** queries only the fixed loopback `127.0.0.1:11434/api/tags`
and requires the exact installed local `qwen3-vl:2b` tag. It does not launch
Ollama, use a cloud model, or pull a model. An explicit **Run local model demo**
sends a fixed synthetic text message to the same loopback `/api/chat`, with no
tools/images, 32 predicted tokens, 1024 context, no keep-alive, 60-second timeout,
no redirects or paid/external fallback. One diagnostic runs at a time.
The actual returned text and success/failure are stored as
`local_ollama_demo`. Only the expected marker from a completed response by the
fixed model counts as success. An unavailable or unexpected response is failed,
not simulated. This is a limited model smoke test, not a company task executor.