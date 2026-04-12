# AI Code Board

## Live Demo
https://wix-foundry-26-boston.vercel.app/

## Task Lifecycle

```mermaid
flowchart TD
    User([User]) -->|"POST /api/tasks"| Create["Create Task\n(auto-generate title via Gemini Flash)"]
    Create --> Open["📋 Open"]

    Open -->|"POST /api/tasks/[id]/move"| Validate{"Settings\nconfigured?"}
    Validate -->|"Missing keys/repo"| Open
    Validate -->|"Yes"| Backlog["⏳ Agent Backlog"]

    Backlog -->|"Cron picks task\n(FIFO, if free slots)"| StartSandbox["Start Vercel Sandbox\n1. Install Claude Code\n2. Clone repo\n3. Run claude -p (detached)"]
    StartSandbox -->|"Success"| Working["🔄 Agent Working\n(sandbox_id + cmd_id stored)"]
    StartSandbox -->|"Setup failed\n& retries left"| Backlog
    StartSandbox -->|"Setup failed\n& no retries"| Failed

    Working -->|"Cron checks status\n(every minute)"| Check{"Sandbox\nresult?"}
    Check -->|"Still running"| Working
    Check -->|"Exit code 0\nor JSON result"| Done["✅ Agent Done"]
    Check -->|"Failed &\nretries left"| Backlog
    Check -->|"Failed &\nno retries"| Failed["❌ Agent Failed"]

    Failed -->|"POST /api/tasks/[id]/retry\n(update description, reset retries)"| Backlog

    style Open fill:#6366f1,color:#fff
    style Backlog fill:#a855f7,color:#fff
    style Working fill:#06b6d4,color:#fff
    style Done fill:#22c55e,color:#fff
    style Failed fill:#ef4444,color:#fff
```
