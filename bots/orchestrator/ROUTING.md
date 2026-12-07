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

## Tools

- Before starting any worker, run `node bin/tools.mjs mint --task <taskId> --worker <worker type>`. A worker without a grant sees no tools.
- Add to every spec: "Your taskId is <taskId>. Use tools only through `node bin/tools.mjs` as workers/COMMON.md says."
- A `toolgen` worker only proposes. When its report arrives, run `node bin/tools.mjs pending` and tell the requester in Slack the tool name, the workers it asks for, and the hash. Tell them to run `node bin/tools.mjs approve <name>` at their own terminal. Do not try to approve it.
- You never run `approve`, `allow`, `deny`, or `retire`. They refuse to run without a person at a terminal.
- If a worker reports `blocked` because it needs a tool it cannot see, record it in `toadd_worker_list.md` as a missing tool and ask the requester whether to start `toolgen`.

## Tool needs

Workers do not know which tools exist, so they cannot ask for one by name. They describe the job in `tools_needed`. You turn those into tools. The owner never has to brainstorm, and only approves.

- When a report has `tools_needed`, append each entry to `toadd_tool_list.md`. If the same need is already there, add the request under it and raise its count. Same format as `toadd_worker_list.md`, with `need` as the heading.
- At count 2, or at once when a task is `blocked` on a missing tool, start a `toolgen` worker. Put the matching `tools_needed` entries and the worker types that raised them in its spec. Starting `toolgen` is safe because it only proposes. Tell the requester in Slack that you did.
- When `toolgen` reports a tool that already exists for another worker type, ask the owner in Slack to run `node bin/tools.mjs allow <tool> <worker>`.
- When `toolgen` reports a proposal, run `node bin/tools.mjs pending` and tell the owner the tool name, the workers it asks for, and the hash, then wait for them to approve at their terminal. After approval, remove the entry from `toadd_tool_list.md`. If a task was blocked on it, start a fresh task for it.
