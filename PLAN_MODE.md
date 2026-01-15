# Plan Mode

## Problem

When tackling complex tasks, AI agents often dive straight into implementation
without fully understanding the codebase context or considering edge cases the
user may have overlooked. This can lead to incomplete solutions, wasted
iterations, and implementations that miss important requirements.

## Solution

Plan mode introduces a structured planning phase where the agent explores the
codebase to gather context, generates clarifying questions to surface potential
issues, and presents a detailed plan for user review before writing any code.
Users can toggle into plan mode by pressing `Shift+Tab` twice (similar to Claude
Code), or by using the `/plan` command. Once the user approves the plan, the
agent proceeds with implementation—ensuring alignment before any changes are
made.

## Example Usage

```
$ gemini
> Add authentication to the API endpoints

[Press Shift+Tab twice to enter plan mode]

Mode: PLAN

Exploring codebase for context...
- Found existing middleware in src/middleware/
- API routes defined in src/routes/api/

Questions:
1. Should we use JWT or session-based authentication?
2. Which endpoints should remain public (e.g., health checks)?
3. Should we add rate limiting alongside auth?

Proposed Plan:
1. Create auth middleware in src/middleware/auth.ts
2. Add JWT token validation logic
3. Update route handlers to use auth middleware
4. Add tests for protected endpoints

[User reviews and approves]

Proceeding with implementation...
```
