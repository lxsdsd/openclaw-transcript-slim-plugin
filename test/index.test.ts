import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import plugin from '../index.js';
import { normalizeConfig } from '../src/config.js';
import { applyTranscriptSlimPolicy } from '../src/slim.js';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('transcript-slim plugin', () => {
  it('registers tool_result_persist hook', () => {
    const on = vi.fn();
    plugin.register({ on, pluginConfig: {} });
    expect(on).toHaveBeenCalledTimes(1);
    expect(on.mock.calls[0]?.[0]).toBe('tool_result_persist');
  });

  it('externalizes oversized web_search payloads', () => {
    const artifactRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'transcript-slim-'));
    tempDirs.push(artifactRoot);
    const result = applyTranscriptSlimPolicy({
      config: normalizeConfig({ artifactRoot }),
      toolName: 'web_search',
      toolCallId: 'call-1',
      message: {
        role: 'toolResult',
        toolName: 'web_search',
        content: [{ type: 'text', text: 'large search result' }],
        details: {
          query: 'openclaw token best practices',
          provider: 'tavily',
          results: Array.from({ length: 6 }, (_, idx) => ({
            title: `Result ${idx + 1}`,
            url: `https://example.com/${idx + 1}`,
            score: 0.9 - idx * 0.1,
            snippet: 'x'.repeat(500),
          })),
        },
      },
    });

    const text = (result.message.content as Array<{ text: string }>)[0]?.text;
    expect(text).toContain('[transcript-slim]');
    expect(text).toContain('openclaw token best practices');
    const toolDir = path.join(artifactRoot, 'web_search');
    expect(fs.readdirSync(toolDir).length).toBe(1);
  });

  it('keeps small payloads inline', () => {
    const result = applyTranscriptSlimPolicy({
      config: normalizeConfig({}),
      toolName: 'web_search',
      toolCallId: 'call-2',
      message: {
        role: 'toolResult',
        toolName: 'web_search',
        content: [{ type: 'text', text: 'small search result' }],
        details: {
          query: 'small',
          provider: 'tavily',
          results: [{ title: 'Only one', url: 'https://example.com/1', score: 0.9, snippet: 'short' }],
        },
      },
    });

    expect((result.message.content as Array<{ text: string }>)[0]?.text).toBe('small search result');
  });

  it('externalizes oversized read payloads', () => {
    const artifactRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'transcript-slim-'));
    tempDirs.push(artifactRoot);
    const result = applyTranscriptSlimPolicy({
      config: normalizeConfig({ artifactRoot, read: { enabled: true, thresholdChars: 100, previewChars: 80 } }),
      toolName: 'read',
      toolCallId: 'call-read-1',
      message: {
        role: 'toolResult',
        toolName: 'read',
        content: [{ type: 'text', text: 'x'.repeat(400) }],
      },
    });

    const text = (result.message.content as Array<{ text: string }>)[0]?.text;
    expect(text).toContain('[transcript-slim]');
    expect(text).toContain('"tool": "read"');
    const toolDir = path.join(artifactRoot, 'read');
    expect(fs.readdirSync(toolDir).length).toBe(1);
  });

  it('externalizes oversized exec payloads with a compact summary', () => {
    const artifactRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'transcript-slim-'));
    tempDirs.push(artifactRoot);
    const result = applyTranscriptSlimPolicy({
      config: normalizeConfig({ artifactRoot, exec: { enabled: true, thresholdChars: 100, previewChars: 80 } }),
      toolName: 'exec',
      toolCallId: 'call-exec-1',
      message: {
        role: 'toolResult',
        toolName: 'exec',
        content: [{ type: 'text', text: 'completed' }],
        details: {
          status: 'completed',
          exitCode: 0,
          durationMs: 1200,
          cwd: '/tmp/demo',
          aggregated: 'y'.repeat(500),
        },
      },
    });

    const text = (result.message.content as Array<{ text: string }>)[0]?.text;
    expect(text).toContain('[transcript-slim]');
    expect(text).toContain('"tool": "exec"');
    expect(text).toContain('"status": "completed"');
    const toolDir = path.join(artifactRoot, 'exec');
    expect(fs.readdirSync(toolDir).length).toBe(1);
  });
});
