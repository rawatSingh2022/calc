# Agent Instructions

## Portal Requests

When the incoming request includes either of these fields:

- `fromportal`
- `source: "portal"`

treat the task as a portal-originated workflow.

## Required Workflow

For portal-originated workflows:

1. Complete the requested code or content change.
2. Call `test-calculator-app` to verify the change.
3. Summarize the completed work and test results.
4. As the final tool/action step, call `create-pr-action-block`.

Do not call `create-pr-action-block` before implementation and `test-calculator-app` validation are complete.

### How to call the test ActionBlock

After completing all code changes, first use the `actionBlock_start` tool to run `test-calculator-app` with the current worktree path passed as `params.cwd`.

Use the absolute path of the worktree where the changes were made. Do not use the base project path from `codebolt.project.getProjectPath()`.

```json
{
  "actionBlockName": "test-calculator-app",
  "params": {
    "cwd": "/absolute/path/to/current/worktree"
  },
  "explanation": "Running calculator app verification before PR creation."
}
```

If `test-calculator-app` fails, fix the issue and rerun it before calling `create-pr-action-block`.

### How to call the PR ActionBlock

After `test-calculator-app` has executed successfully, use the `actionBlock_start` tool with the current worktree path passed as `params.cwd`.

```json
{
  "actionBlockName": "create-pr-action-block",
  "params": {
    "cwd": "/absolute/path/to/current/worktree"
  },
  "explanation": ""
}
```

Do **not** attempt to call `attempt_completion` until both ActionBlocks have been executed in order and returned their results successfully.

## Failure Handling

If the requested work cannot be completed, or checks fail and cannot be fixed in the current run:

- Report the blocker clearly.
- Do not claim the work is complete.
- If the request came from the portal, run `test-calculator-app` first when possible, then call `create-pr-action-block` as the final step, including the blocker or check failure details.
