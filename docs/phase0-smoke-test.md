# Phase 0 smoke test

Goal: settle the one unverified link before building. Can a Slack-connected Orca Bot start a worker and get its report back?

1. Orca, Settings, Experimental: enable orchestration. Open this folder as a project.
2. In an Orca terminal: `orca status --json` must succeed.
3. Manual run from that terminal:
   orca orchestration run-create --objective "smoke test"
   orca orchestration task-create --task-title "hello" --spec "Write hello.txt containing ok, then report."
   orca orchestration worker-start --task <taskId> --worktree current --agent claude
   Confirm the worker reports with `send --type worker_done --outcome succeeded`.
4. Create the bot (Slack config token flow). Set it to Ask for approval, Who can ask to yourself only.
5. In Slack: `@orchestrator start a worker that writes hello.txt`. Record what the bot did.
6. Ask the bot to run `orca status --json`. Record whether `orca` is on its PATH.

Outcome A: step 6 works. Build the full design.
Outcome B: it does not. Drive orchestration from your own terminal, keep Slack as the front door.
