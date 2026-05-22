# AgentGrade Scan

[![AgentGrade score for agentgrade.com](https://agentgrade.com/api/badge?url=https://agentgrade.com)](https://agentgrade.com/s/agentgrade.com)

GitHub Action that scans a URL with [AgentGrade](https://agentgrade.com) and reports its AI agent readiness score — covering MCP, llms.txt, x402, OpenAPI, content negotiation, and more.

Free. No signup. No API key.

## Quickstart

```yaml
- uses: Agentic-Adventures/agentgrade-scan-action@v1
  with:
    url: https://staging.example.com
```

That's it. The Action scans the URL and posts the score as a comment on your pull request.

## Full example

```yaml
name: Agent Readiness
on: pull_request

permissions:
  contents: read
  pull-requests: write   # required for the PR comment

jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: Agentic-Adventures/agentgrade-scan-action@v1
        with:
          url: https://pr-${{ github.event.number }}.preview.example.com
          threshold: 70   # fail the job if score < 70
          comment: true
```

## Inputs

| Input | Required | Default | Description |
|---|---|---|---|
| `url` | yes | — | URL to scan. |
| `threshold` | no | `0` | Minimum score (0-100). Job fails if score is below this. Default `0` never fails. |
| `comment` | no | `true` | Post the result as a PR comment. Requires `permissions: pull-requests: write`. |

## Outputs

| Output | Description |
|---|---|
| `score` | Score from 0 to 100. |
| `grade` | Letter grade (A through F). |
| `report_url` | URL of the full AgentGrade report. |

## How it works

The Action makes a single HTTPS request to `https://agentgrade.com/api/scan?url=<your-url>` and renders the JSON response. AgentGrade probes the URL from an agent's perspective — fetching, parsing, and verifying each declared capability across discovery, capability exposure, content negotiation, payment protocols, and identity.

The Action is a thin client. All scanning runs on AgentGrade's servers; nothing executes on your GitHub runner beyond an HTTP call.

## Privacy

For **public** repositories the Action sends the repository name (`owner/repo`) so AgentGrade can apply a fair per-repo rate limit on the shared GitHub-runner IP pool.

For **private** repositories the Action sends only a SHA-256 hash of the repository name — AgentGrade can rate-limit your CI fairly without ever learning the cleartext name of your private repo.

## License

[MIT](LICENSE) — Copyright AgentGrade.

[agentgrade.com](https://agentgrade.com) · [Knowledge Base](https://agentgrade.com/kb) · [The Agentic Web Index](https://agentgrade.com/leaderboard/)
