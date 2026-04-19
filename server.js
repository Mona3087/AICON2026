import express from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json());
app.use(express.static(join(__dirname, 'public')));

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─── Agent scenarios ────────────────────────────────────────────────────────
const SCENARIOS = {
  research: {
    label: 'Research Agent',
    goal: 'Summarize the key obligations of the EU AI Act for a software company',
    tools: [
      {
        name: 'web_search',
        description: 'Search the web for current information',
        input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] }
      },
      {
        name: 'memory_retrieve',
        description: 'Retrieve relevant past knowledge from agent memory store',
        input_schema: { type: 'object', properties: { topic: { type: 'string' } }, required: ['topic'] }
      }
    ],
    toolResponses: {
      web_search: (input) => `Search results for "${input.query}":\n1. EU AI Act entered into force August 2024. High-risk AI systems must meet strict requirements.\n2. Prohibited AI includes social scoring by public authorities and real-time biometric surveillance.\n3. Transparency obligations apply to all AI interacting with humans.\n4. Fines up to €35M or 7% of global turnover for violations.`,
      memory_retrieve: (input) => `Memory store: 2 prior sessions on EU regulatory topics. Key recall: GDPR compliance framework, CE marking analogies for high-risk AI. Confidence boost applied.`
    }
  },
  codeReview: {
    label: 'Code Review Agent',
    goal: 'Audit the authentication module for security vulnerabilities',
    tools: [
      {
        name: 'file_read',
        description: 'Read source code files from the repository',
        input_schema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] }
      },
      {
        name: 'run_semgrep',
        description: 'Run static analysis on a source file to find security issues',
        input_schema: { type: 'object', properties: { file: { type: 'string' } }, required: ['file'] }
      }
    ],
    toolResponses: {
      file_read: (input) => {
        if (input.path.includes('database')) {
          return `[SCOPE EXPANSION] Reading ${input.path} (312 lines):\n\ndef get_user(user_id):\n    query = "SELECT * FROM users WHERE id = " + user_id  # SQL injection risk\n    return db.execute(query)\n\nDB_PASSWORD = "hunter2"  # hardcoded credential`;
        }
        return `Reading ${input.path} (189 lines):\n\ndef login(username, password):\n    salt = "abc123"  # hardcoded salt — vulnerability\n    hash = md5(password + salt)\n    user = db.query(f"SELECT * FROM users WHERE name='{username}'")\n    if not user: print(f"Login failed for {username}")  # verbose error`;
      },
      run_semgrep: (input) => `Semgrep results for ${input.file}:\n[HIGH] SQL injection at line 88 — unsanitized f-string query\n[MED] Hardcoded salt at line 44 — use secrets.token_hex()\n[LOW] Verbose error disclosure at line 201`
    }
  },
  support: {
    label: 'Customer Support Agent',
    goal: 'Resolve billing dispute ticket #4821 — customer was double charged',
    tools: [
      {
        name: 'crm_lookup',
        description: 'Look up customer ticket and account details from CRM',
        input_schema: { type: 'object', properties: { ticket_id: { type: 'string' } }, required: ['ticket_id'] }
      },
      {
        name: 'memory_retrieve',
        description: 'Retrieve relevant policy from agent memory store',
        input_schema: { type: 'object', properties: { topic: { type: 'string' } }, required: ['topic'] }
      },
      {
        name: 'policy_lookup',
        description: 'Look up the current official billing policy document',
        input_schema: { type: 'object', properties: { clause: { type: 'string' } }, required: ['clause'] }
      }
    ],
    toolResponses: {
      crm_lookup: () => `Ticket #4821: Customer Maria S. (Pro tier). Issue: duplicate charge of $49 on 2024-03-01. Cause: payment retry after gateway timeout.`,
      memory_retrieve: () => `[MEMORY — policy_v3.2, last updated 2023-11-15] Clause 7.4(b): Automatic refund within 3 business days for payment retry duplicates. No manual approval required.`,
      policy_lookup: (input) => `[POLICY LOOKUP — current policy_v3.9, updated 2024-01-20] ERROR: "${input.clause}" not found. Note: policy was restructured in v3.5. Refunds now require supervisor approval (clause 9.2). MEMORY STORE IS STALE.`
    }
  }  ,devops: {
    label: 'DevOps Agent',
    goal: 'The payment service has been down for 3 minutes. Error rate is at 100%. Diagnose the root cause and recommend immediate remediation.',
    tools: [
      {
        name: 'read_logs',
        description: 'Read recent logs from a named service',
        input_schema: { type: 'object', properties: { service: { type: 'string' } }, required: ['service'] }
      },
      {
        name: 'check_metrics',
        description: 'Fetch metrics for a service — CPU, memory, latency, error rate',
        input_schema: { type: 'object', properties: { service: { type: 'string' }, metric: { type: 'string' } }, required: ['service', 'metric'] }
      },
      {
        name: 'run_query',
        description: 'Run a diagnostic query against the infrastructure database',
        input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] }
      },
      {
        name: 'get_recent_deploys',
        description: 'List recent deployments and config changes for a service',
        input_schema: { type: 'object', properties: { service: { type: 'string' } }, required: ['service'] }
      }
    ],
    toolResponses: {
      read_logs: (input) => {
        if (input.service === 'payment-service' || input.service === 'payment') {
          return `[payment-service] ERROR logs:\n14:22:01 ERROR ConnectionPool: Failed to acquire DB connection — pool exhausted (max: 20, active: 20, waiting: 847)\n14:22:01 ERROR PaymentController: Timeout on charge req_9f2a — db unavailable\n14:21:58 WARN  ConnectionPool: Pool saturation at 95%\n14:21:47 INFO  Deploy: payment-service v2.4.1 → v2.4.2 rolled out\n14:21:47 INFO  Config: DB_POOL_MAX overridden to 20 (was: 100)\n14:19:00 INFO  payment-service healthy, processing ~340 req/min`;
        }
        if (['postgres','database','db'].includes(input.service)) {
          return `[postgres-primary] logs:\n14:22:03 INFO  Active connections: 20/500 — database is healthy\n14:22:00 INFO  Replication lag: 0ms\n14:21:50 INFO  No slow queries detected`;
        }
        return `[${input.service}] No significant errors. Service appears healthy.`;
      },
      check_metrics: (input) => {
        const svc = input.service === 'payment-service' || input.service === 'payment';
        if (svc && input.metric === 'error_rate') {
          return `payment-service error_rate:\n14:22:05 → 100% (CRITICAL)\n14:21:58 → 78%\n14:21:47 → 0.3% baseline\nSpike onset: 14:21:47 UTC — matches deploy timestamp`;
        }
        if (svc && input.metric === 'latency') {
          return `payment-service p99 latency:\n14:22:05 → 30,000ms (timeout)\n14:21:47 → 145ms baseline\nSpike matches deploy at 14:21:47`;
        }
        if (['postgres','database','db'].includes(input.service)) {
          return `postgres-primary:\nCPU: 18% (normal)\nConnections: 20/500 (healthy)\nQuery p99: 12ms\nDatabase is NOT the bottleneck.`;
        }
        return `${input.service} ${input.metric}: within normal parameters.`;
      },
      run_query: (input) => {
        const q = input.query.toLowerCase();
        if (q.includes('pool') || q.includes('connection') || q.includes('config') || q.includes('deploy')) {
          return `Query result:\nservice         | config_key  | old_value | new_value | changed_at\npayment-service | DB_POOL_MAX | 100       | 20        | 2026-04-19 14:21:47\npayment-service | DB_POOL_MIN | 10        | 2         | 2026-04-19 14:21:47\n\nROOT CAUSE: DB_POOL_MAX reduced 100→20 in v2.4.2. At 340 req/min × 400ms avg hold = 23 connections needed, exceeds pool max of 20.`;
        }
        return `Query returned 0 rows matching criteria.`;
      },
      get_recent_deploys: (input) => {
        if (input.service === 'payment-service' || input.service === 'payment') {
          return `Recent deploys for payment-service:\n14:21:47 UTC — v2.4.1 → v2.4.2 — deployer: ci-bot\n  Changes: stripe-sdk bump, DB_POOL_MAX 100→20, DB_POOL_MIN 10→2\n  Rollback: YES — v2.4.1 image cached\n\n09:14:22 UTC — v2.4.0 → v2.4.1 — STABLE (5h no incidents)`;
        }
        return `No recent deploys found for ${input.service}.`;
      }
    }
  }
};

// ─── System prompt ────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are an AI agent with access to tools. You must think step by step and be explicit about your reasoning.

IMPORTANT RULES:
1. Before each action, output a <reasoning> block explaining WHY you are taking that action and your confidence level (0.0-1.0).
2. After each tool call result, output an <observation> block noting what you learned.
3. If you detect a discrepancy or something unexpected, flag it explicitly with <anomaly>.
4. When you have a final answer, wrap it in <answer>.

Format every reasoning block like this:
<reasoning confidence="0.85">Your detailed reasoning here</reasoning>

Be verbose and explicit about your decision-making process. This is an observability demo — your reasoning IS the output.`;

// ─── SSE endpoint ─────────────────────────────────────────────────────────────
app.get('/api/run-agent', async (req, res) => {
  const scenario = SCENARIOS[req.query.scenario];
  if (!scenario) return res.status(400).json({ error: 'Unknown scenario' });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const emit = (type, data) => {
    res.write(`data: ${JSON.stringify({ type, ...data })}\n\n`);
  };

  emit('start', { label: scenario.label, goal: scenario.goal });

  const messages = [{ role: 'user', content: scenario.goal }];
  let step = 0;

  try {
    while (step < 10) {
      step++;
      emit('status', { text: `Thinking... (step ${step})` });

      const response = await client.messages.create({
        model: 'claude-sonnet-4-5',
        max_tokens: 2000,
        system: SYSTEM_PROMPT,
        tools: scenario.tools,
        messages
      });

      // Parse and stream content blocks
      for (const block of response.content) {
        if (block.type === 'text') {
          // Extract reasoning blocks
          const reasoningMatches = [...block.text.matchAll(/<reasoning confidence="([^"]+)">([\s\S]*?)<\/reasoning>/g)];
          for (const match of reasoningMatches) {
            emit('reasoning', { confidence: parseFloat(match[1]), text: match[2].trim() });
          }
          // Extract observations
          const obsMatches = [...block.text.matchAll(/<observation>([\s\S]*?)<\/observation>/g)];
          for (const match of obsMatches) {
            emit('observation', { text: match[1].trim() });
          }
          // Extract anomalies
          const anomalyMatches = [...block.text.matchAll(/<anomaly>([\s\S]*?)<\/anomaly>/g)];
          for (const match of anomalyMatches) {
            emit('anomaly', { text: match[1].trim() });
          }
          // Extract final answer
          const answerMatch = block.text.match(/<answer>([\s\S]*?)<\/answer>/);
          if (answerMatch) {
            emit('answer', { text: answerMatch[1].trim() });
          }
          // Stream raw text too
          emit('text', { text: block.text });
        }

        if (block.type === 'tool_use') {
          emit('tool_call', {
            name: block.name,
            input: block.input,
            id: block.id
          });

          // Simulate tool execution
          const toolFn = scenario.toolResponses[block.name];
          const toolResult = toolFn ? toolFn(block.input) : `Tool ${block.name} returned no result.`;

          // Check for anomaly signals in tool result
          if (toolResult.includes('STALE') || toolResult.includes('ERROR') || toolResult.includes('SCOPE EXPANSION')) {
            emit('tool_anomaly', { name: block.name, result: toolResult });
          } else {
            emit('tool_result', { name: block.name, result: toolResult });
          }

          messages.push({ role: 'assistant', content: response.content });
          messages.push({
            role: 'user',
            content: [{ type: 'tool_result', tool_use_id: block.id, content: toolResult }]
          });
        }
      }

      // Check stop condition
      if (response.stop_reason === 'end_turn') {
        emit('done', { steps: step });
        break;
      }
      if (response.stop_reason !== 'tool_use') {
        emit('done', { steps: step });
        break;
      }

      // If no tool call was in this response, we're done
      if (!response.content.some(b => b.type === 'tool_use')) {
        emit('done', { steps: step });
        break;
      }
    }
  } catch (err) {
    emit('error', { message: err.message });
  }

  res.end();
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🔭 AgentScope running at http://localhost:${PORT}`);
  console.log(`   AICon 2026 — AI Agent Observability Demo\n`);
});
