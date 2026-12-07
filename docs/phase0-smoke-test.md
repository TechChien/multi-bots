# Phase 0 smoke test

Goal: settle the one unverified link before building. Can a Slack-connected Orca Bot start a worker and get its report back?

## Steps

1. In Orca, go to **Settings > Experimental** and enable orchestration. Open this folder as a project.
2. In an Orca terminal, run `orca status --json`. It must succeed.
3. Run the following manually from that terminal:

   ```sh
   orca orchestration run-create --objective "smoke test"
   orca orchestration task-create --task-title "hello" --spec "Write hello.txt containing ok, then report."
   orca orchestration worker-start --task task_2560afc3d575 --worktree current --agent claude
   ```

   Run these from this project's folder, not your home folder. `--worktree current` uses the terminal's directory.

   Confirm with `orca orchestration inbox`. A `worker_done` message for your task ID means the report arrived. `[unhandled]` is expected until a coordinator reads it.

   Result (done once): `worker_done` arrived, but the file landed in the home folder because the terminal was there.
4. Create the bot.
   - a. In the sidebar, go to the **Bots** section and select **`+`** (New bot or group) **> New bot > Start from scratch**. If there is no Bots section, go to **Settings > Bots > Enable bots**.
   - b. Name it `orchestrator`. In **Who it is and what it does**, write one sentence. Check the line showing which computer and agent it runs on (select **Change** to pick another). Select **Create**.
   - c. Sign in to Orca (required for Slack).
   - d. Open the bot's **Connectors** tab and select **Add a connector > Slack**. Select **Get your configuration token**. In Slack app settings, under **Your App Configuration Tokens**, select **Generate Token**, pick the workspace, and copy the Refresh Token (starts with `xoxe-`) into Orca.
   - e. Approve the bot's app in Slack. If your workspace needs an admin to approve apps, wait for them.
   - f. Set the bot to **Ask for approval** (see **Security > Permissions** in the docs). Leave **Who can ask** as only you.
   - g. In the bot's first chat, tell it to work in the `multi-bots` folder and to read `bots/orchestrator/WORKERS.md` and `ROUTING.md`.
5. In Slack, send `@orchestrator start a worker that writes hello.txt`. Record what the bot did.
6. Ask the bot to run `orca status --json`. Record whether `orca` is on its PATH.

## Outcomes

- **Outcome A:** step 6 works. Build the full design.
- **Outcome B:** step 6 does not work. Drive orchestration from your own terminal, and keep Slack as the front door.

## Result (2026-12-07)

Outcome A. The Slack request reached the bot, the bot started a coder worker through `orca orchestration`, the worker wrote `hello.txt` in the repo, and the bot logged it in `runs/routing-log.md`. The bot also ran `orca status --json`.

Seen on the way: three dispatches to a codex coder stopped on a provider error before the coder moved to claude. Dispatches are retried, so check the routing log after each run.

## Phase 0b (not yet run)

1. Ask the bot for something no worker handles, for example "book a meeting room". Expect a new entry in `toadd_worker_list.md` and a reply naming the missing worker type.
2. Ask for a mixed request, for example "summarize the repo layout and book a meeting room". Expect the research part to run and only the second part to be recorded.
3. Ask for the same missing thing again. Expect the count to rise on the existing entry.
