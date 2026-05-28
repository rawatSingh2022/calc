# Agent Instructions

## Portal Requests

When the incoming request includes either of these fields:

- `fromportal`
- `source: "portal"`

treat the task as a portal-originated workflow.

## Required Workflow

For portal-originated workflows:

1. Complete the requested code or content change.
2. Run the relevant local checks before finalizing.
   - For this static webpage, prefer the matching plans in `agent-check-plans/`.
   - Use `agent-check run <plan> --no-llm` for deterministic checks.
3. Summarize the completed work and check results.
4. As the final tool/action step, call `create-pr-action-block`.

Do not call `create-pr-action-block` before implementation and validation are complete.

## Failure Handling

If the requested work cannot be completed, or checks fail and cannot be fixed in the current run:

- Report the blocker clearly.
- Do not claim the work is complete.
- If the request came from the portal, still call `create-pr-action-block` as the final step, including the blocker or check failure details.


