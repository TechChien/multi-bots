# Worker table

The only list of workers the orchestrator may use. Add a row to add a worker type.

| worker   | handles (keywords and kinds of task)       | agent  | access                                                  | brief               | status |
| -------- | ------------------------------------------ | ------ | ------------------------------------------------------- | ------------------- | ------ |
| research | find, list, summarize, compare, read-only  | claude | read-only (writes only runs/reports/)                   | workers/research.md | active |
| coder    | fix, implement, refactor, edit code, tests | claude | edits inside the scope the task lists                   | workers/coder.md    | active |
| toolgen  | script, tool, automate, generate a utility | claude | writes proposals only, never runs generated code        | workers/toolgen.md  | active |

Only rows with status `active` are routable. Use `planned` for a type you have decided to build but not finished.
