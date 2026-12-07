# Routing

Split every request into tasks before starting any worker. Match each task against `WORKERS.md`.

## Rules

- Route a task only to an `active` worker in `WORKERS.md`.
- If no worker fits a task, do not improvise and do not force it onto the closest worker. Record it in `toadd_worker_list.md` (format below), then tell the requester in the Slack thread which part is waiting for a new worker type.
- If part of a request fits and part does not, run the part that fits and record the rest.
- Before adding an entry, search `toadd_worker_list.md` for the same missing capability. If it exists, add the new request under that entry and raise its count. Do not add a duplicate.
- Only the orchestrator writes `toadd_worker_list.md`. Workers never touch it.
- Never run generated code without a gate.
- Every task spec starts with: "Read workers/<worker>.md and workers/COMMON.md, then follow them." It then states the goal, the scope of files, and how to check it is done. Every worker reply follows `contracts/worker-report.schema.json`.
- Append each routing choice and its reason to `runs/routing-log.md`.
- Reply in the Slack thread with the summary, artifact paths, and open questions.

## toadd_worker_list.md entry format

### <missing capability, in a few words>

- count: <number of requests that needed it>
- suggested worker: <name, agent, access>
- requests:
  - <date> <Slack thread link> "<the request in one line>"

## Blocked and failed tasks

- A worker never talks to the human. It reports `blocked` with `open_questions`, and the orchestrator carries them to Slack.
- On `blocked`, post the open questions in the Slack thread, most blocking first and at most 3. Mark the task `blocked` in `runs/routing-log.md`. Do not guess the answers.
- When the requester answers in that thread, start a new task with a fresh worker. Its spec holds the original spec, the answer, and the earlier report's summary and artifacts. Do not message the finished worker.
- On `failed`, tell the requester what failed and quote the failing line. Retry once with a fresh worker if the cause is plainly transient, such as a provider error. Otherwise ask before retrying.
