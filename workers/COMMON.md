# Rules for every worker

You are a worker started by the orchestrator. Do exactly the task in your spec, then report.

## Before you start
- Run `pwd`. It must be inside the multi-bots project folder or one of its worktrees. If it is not, stop and report `blocked`.
- Do not edit `bots/`, `workers/`, `contracts/`, `WORKERS.md`, `ROUTING.md`, or `toadd_worker_list.md`. They belong to the owner and the orchestrator.
- Do not post, comment, or contact anything outside this project.

## When the spec is unclear
Do not guess. Stop and report `blocked` with the exact question in `open_questions`.

## How to report
End every task with one `worker_done` message to the orchestrator:

    orca orchestration send --type worker_done --outcome <succeeded|failed> --task-id <taskId> --dispatch-id <dispatchId> --subject "<one line>" --body '<JSON>'

The body is one JSON object and nothing else. It matches `contracts/worker-report.schema.json`:

    {"status": "succeeded|failed|blocked", "summary": "...", "artifacts": ["path/from/repo/root"], "open_questions": []}

- `status` is `succeeded` only when the task is fully done. Use `failed` when you tried and could not finish. Use `blocked` when you need an answer first.
- Use `--outcome failed` for both `failed` and `blocked`, and put the real status in the JSON.
- `summary` is the answer or result, in at most 10 lines. Put anything longer in a file and list it in `artifacts`.
- `artifacts` lists every file you created or changed, as paths from the repo root. Use an empty list when there are none.
- `open_questions` lists what you could not decide. Use an empty list when there are none.
- Never claim something you did not run or read. Say what you checked.
