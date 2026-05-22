import * as core from '@actions/core';
import * as github from '@actions/github';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const VERSION = '1.0.0';
const API_BASE = 'https://agentgrade.com';
const USER_AGENT = `AgentGrade-Scan-Action/${VERSION} (+https://github.com/Agentic-Adventures/agentgrade-scan-action)`;

interface ScanResponse {
  score?: { pct: number; grade: string };
  domain?: string;
  summary?: string;
  error?: string;
}

function isRepoPublic(): boolean {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) return false;
  try {
    const event = JSON.parse(readFileSync(eventPath, 'utf8'));
    return event.repository?.private === false;
  } catch {
    return false;
  }
}

function buildHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': USER_AGENT,
    'X-AgentGrade-Client': `scan-action/${VERSION}`,
    Accept: 'application/json',
  };
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) return headers;
  if (isRepoPublic()) {
    headers['X-GitHub-Repository'] = repo;
  } else {
    // Stable identifier without leaking the cleartext name of private repos.
    headers['X-GitHub-Repository-Hash'] = createHash('sha256').update(repo).digest('hex');
  }
  return headers;
}

async function postPrComment(score: number, grade: string, reportUrl: string): Promise<void> {
  const ctx = github.context;
  const prNumber = ctx.payload.pull_request?.number;
  if (!prNumber) {
    core.info('Not a pull_request event — skipping PR comment.');
    return;
  }
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    core.warning('GITHUB_TOKEN missing — cannot post PR comment. Add `permissions: pull-requests: write` to the workflow.');
    return;
  }
  const octokit = github.getOctokit(token);
  const body = `**[AgentGrade](https://agentgrade.com)**: ${score}/100 (${grade}) — [view full report](${reportUrl})`;
  try {
    await octokit.rest.issues.createComment({
      ...ctx.repo,
      issue_number: prNumber,
      body,
    });
  } catch (err) {
    core.warning(`Could not post PR comment: ${(err as Error).message}`);
  }
}

async function run(): Promise<void> {
  const url = core.getInput('url', { required: true });
  const threshold = parseInt(core.getInput('threshold') || '0', 10);
  const comment = (core.getInput('comment') || 'true').toLowerCase() === 'true';

  try {
    new URL(url);
  } catch {
    core.setFailed(`Invalid URL: ${url}`);
    return;
  }

  core.info(`Scanning ${url} with AgentGrade...`);
  const apiUrl = `${API_BASE}/api/scan?url=${encodeURIComponent(url)}`;
  const res = await fetch(apiUrl, { headers: buildHeaders() });

  if (res.status === 429) {
    const scope = res.headers.get('x-ratelimit-scope') || 'ip';
    core.setFailed(`Rate limit exceeded (scope: ${scope}). Try again later.`);
    return;
  }

  const data = (await res.json()) as ScanResponse;
  if (!res.ok || !data.score) {
    core.setFailed(`Scan failed: ${data.error || `HTTP ${res.status}`}`);
    return;
  }

  const { pct, grade } = data.score;
  const domain = data.domain || new URL(url).hostname;
  const reportUrl = `${API_BASE}/s/${encodeURIComponent(domain)}`;

  core.setOutput('score', String(pct));
  core.setOutput('grade', grade);
  core.setOutput('report_url', reportUrl);
  core.info(`Score: ${pct}/100 (${grade})`);
  core.info(`Report: ${reportUrl}`);

  if (comment) await postPrComment(pct, grade, reportUrl);

  if (pct < threshold) {
    core.setFailed(`Score ${pct} is below threshold ${threshold}.`);
  }
}

run().catch((err) => core.setFailed((err as Error).message));
