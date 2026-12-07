# Routing

Split every request into tasks before starting any worker.

| keywords                 | worker  | agent  | access    |
|--------------------------|---------|--------|-----------|
| find, list, summarize    | research| claude | read-only |
| fix, implement, refactor | coder   | codex  | edits     |
| script, tool, automate   | toolgen | claude | gated run |

## Rules
- A task needing none of these rows gets a one-line question back in the Slack thread.
- Never run generated code without a gate.
- Every worker reply follows contracts/worker-report.schema.json.
- Append each routing choice and its reason to runs/routing-log.md.
- Reply in the Slack thread with the summary, artifact paths, and open questions.
