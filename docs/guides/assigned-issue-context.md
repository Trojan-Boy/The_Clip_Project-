# Verified assigned issue context

The server resolves the currently assigned issue from its own database using the run issue ID, company ID and exact assignee ID, then provides a bounded title/description/status/priority snapshot to the coding CLI. Incoming run metadata cannot substitute a different issue. Missing/mismatched assignment stops Antigravity before subprocess execution. This does not grant access to arbitrary issues, external websites, credentials, or broader filesystem permissions.

Antigravity keeps `--sandbox`. The adapter logs a bounded response to the same verified issue once returned; it does not auto-mark an issue done or claim a real security check succeeded. An explicit `Status: Blocked` response is treated as a blocked run, not successful completed work. Agent-specific instructions and work-directory restrictions remain in force. The demo instance has its own run-auth JWT secret; the secret is only local config, never part of this repository.

Verified: six adapter regression tests pass, including a synthetic task marker in its actual prompt, mismatched assignment denial and explicit blocked-result detection. The live Clip Studio Demo synthetic issue CLI-1 returned its exact marker in an issue comment, was marked done after verification, and the test CTO configuration was restored. No website scan or live security task was executed.
