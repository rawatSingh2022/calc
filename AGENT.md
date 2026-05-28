# Agent Instructions

## Portal Requests

When the incoming request includes either of these fields:

- `fromportal`
- `source: "portal"`

treat the task as a portal-originated workflow.

## Required Workflow

For portal-originated workflows:

1. Complete the requested code or content change.
2. Summarize the completed work and check results.
3. As the final tool/action step, call `create-pr-action-block`.

Do not call `create-pr-action-block` before implementation and validation are complete.

### How to call the ActionBlock

After completing all code changes, use the `actionBlock_start` tool with the current worktree path passed as `params.cwd`.

Use the absolute path of the worktree where the changes were made. Do not use the base project path from `codebolt.project.getProjectPath()`.

```json
{
  "actionBlockName": "create-pr-action-block",
  "params": {
    "cwd": "/absolute/path/to/current/worktree"
  },
  "explanation": ""
}
```

Do **not** attempt to call `attempt_completion` until the ActionBlock has been executed and returned its results successfully.

## Failure Handling

If the requested work cannot be completed, or checks fail and cannot be fixed in the current run:

- Report the blocker clearly.
- Do not claim the work is complete.
- If the request came from the portal, still call `create-pr-action-block` as the final step, including the blocker or check failure details.

