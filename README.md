# AgentScope — AI Agent Observability Demo
### AICon 2026 Live Session Demo

A real, running demo that shows Claude acting as three different AI agents,
with full reasoning traces, MCP tool call logs, and live anomaly detection.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Set your Anthropic API key
export ANTHROPIC_API_KEY=sk-ant-...

# 3. Start the server
npm start

# 4. Open in browser
open http://localhost:3000
```

---

## What It Demos

### Three Agent Scenarios

| Scenario | Demonstrates |
|----------|-------------|
| **Research Agent** | Nominal operation — clean reasoning traces, memory retrieval, web search |
| **Code Review Agent** | Goal drift — agent autonomously expands scope beyond original task |
| **Customer Support Agent** | Hallucination detection — stale memory reference caught by MCP layer |

### What You See Live

- **Reasoning traces** — the agent's explicit chain of thought, confidence-scored
- **Tool calls** — every MCP tool invocation with inputs shown in real time
- **Anomaly detection** — MCP layer intercepts bad tool results before they affect users
- **MCP Trace panel** — structured, standardized log of every tool interaction

---

## Architecture

```
Browser (EventSource)  ←→  Express server  ←→  Claude API
                                ↓
                         Simulated MCP tools
                         (web_search, file_read, crm_lookup, etc.)
```

The server:
1. Receives a scenario request via GET `/api/run-agent?scenario=X`
2. Streams SSE events back to the browser
3. Runs a real agentic loop with Claude using tool_use
4. Intercepts tool results to detect anomalies before passing them back
5. Parses `<reasoning>`, `<observation>`, `<anomaly>`, and `<answer>` tags from the model

---

## Key Files

```
agentscope/
├── server.js          # Express server + agentic loop + SSE streaming
├── public/
│   └── index.html     # Full UI — dark-themed, live-streaming trace viewer
└── package.json
```

---

## Demo Tips

1. **Start with Research Agent** — shows what healthy operation looks like
2. **Run Code Review** — watch confidence drop at the scope expansion step
3. **Run Support Agent** — the hallucination gets caught mid-flight; the response is withheld
4. Use the **MCP Trace panel** on the right to show the audience the structured tool log

---

## Talking Points

- Every `<reasoning>` block is the agent explaining its own decisions
- Confidence scores let you see *when* an agent is uncertain
- MCP provides a standardized schema for every tool call — framework-agnostic observability
- The anomaly banner fires when the observability layer detects stale data or out-of-scope actions
- The customer support response is **withheld** — the hallucination never reaches the user
