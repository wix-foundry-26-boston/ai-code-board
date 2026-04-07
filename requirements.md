# Product requirements
## Example flow
1. User loads the web url (the nextjs app), which requires authentication
2. Once logged-in, user seen the task board, in the task board user can sees statuses
3. First status is "Open", second one is "Agent Backlog", third is "Agent Working On It" the fourth one is "Agent Did It"
4. User can manually move from Open to "Agent Backlog" (and gets a popup "This will put your task in a queue"), but other status moves should only be done by the system
5. The dashboard should keep auto-refreshing task statuses every 30sec to display latest info
6. The dasboard in the toolbar should show how many workers are in progress and how many the system has in total (e.g. 4/10 workers in progess). You can know what's the maximum based on some environment variable.
7. User can create/update/delete tasks which are Open. A task needs to contain a description of what to do. This description will be used the in claude code execution. When there's no created task, there should be a "Create" button.
8. By this time, if user doesn't have associated anthropic api key to her/his user, show a popup where user can enter it and store to the database
9. Also, user should provide github key (and UI should show instructions how to get it), which then can be used in vercel sandbox to fetch codebase and push a PR to it
10. And also ask user to paste github link, e.g. git@github.com:[ORG]/[REPO].git
11. There is a cron job running every few minutes, which checks if there are any tasks which are "Agent Backlog" status AND if there is at least one free vercel sandbox worker, take the oldest created (first-in-first-out), ensure there is mandatory info added (anthropic api key, github link, github api key), and if so - spin up a vercel sandbox for this, where you install claude code, use the Anthropic API key provided in it
12. The claude code should be ran with flag "--dangerously-skip-permissions" and in a headless way (https://code.claude.com/docs/en/headless) with json output
13. It should be instructed to checkout the repo provided, and execute a change provided in the instructions, try to one-shot it. The output json should then be associated back with task. 
14. Cover failure and recovery scenarios (claude code crashed, vercel sandbox crashed), but basically a retry should happen up to 3 times.

## Product design requirements
- I want this tool to look slick, professional yet unique (not boring). For that, pick some trendy colour palette from https://color.adobe.com/explore

# Technical requirements

## Code
- Use typescript
- Use yarn
- Use linter
- Use nextjs
- Add meaningful tests (screenshot tests for frontend, integration tests for API)

## Architecture
- Vercel (the project name is wix-foundry-26-boston)
    - Use vercel sandbox to execute agents.
    - Use cron jobs to check pending tasks
- Supabase (project id is fbxpupswhdvxlovvjpiq, name is wix-foundry-26-boston)
    - Use authentication of supabase (username/password)
    - Figure out tables but be wary of security level (user should be able to access only stuff related to her/himself)

## Extras
- Add MCP for vercel: npx add-mcp https://mcp.vercel.com
- Add MCP for supabase: https://mcp.supabase.com/mcp
- Run /init skill to init this codebase
- Set up databases in supabase through MCP
