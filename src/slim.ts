import { writeArtifactSync } from './artifacts.js';
import type { TranscriptSlimConfig } from './config.js';

type ToolResultMessage = Record<string, unknown>;

type SummaryResult = {
  summary: Record<string, unknown>;
  artifactPayload: Record<string, unknown>;
};

export function applyTranscriptSlimPolicy(params: {
  message: ToolResultMessage;
  toolName?: string;
  toolCallId?: string;
  config: TranscriptSlimConfig;
}): { message: ToolResultMessage } {
  if (!isToolResultMessage(params.message)) {
    return { message: params.message };
  }

  const toolName = resolveToolName(params.message, params.toolName);
  if (!toolName) {
    return { message: params.message };
  }

  const summary = buildSummary({
    message: params.message,
    toolName,
    toolCallId: params.toolCallId,
    config: params.config,
  });
  if (!summary) {
    return { message: params.message };
  }

  const artifactPath = writeArtifactSync({
    artifactRoot: params.config.artifactRoot,
    toolName,
    payload: summary.artifactPayload,
  });
  const text = [
    `[transcript-slim] full ${toolName} payload moved to artifact: ${artifactPath}`,
    '',
    JSON.stringify(summary.summary, null, 2),
  ].join('\n');
  return {
    message: replaceToolResult(params.message, text, {
      transcriptSlim: true,
      toolName,
      artifactPath,
      summary: summary.summary,
    }),
  };
}

function buildSummary(params: {
  message: ToolResultMessage;
  toolName: string;
  toolCallId?: string;
  config: TranscriptSlimConfig;
}): SummaryResult | undefined {
  const details = params.message.details;
  const text = getToolResultText(params.message);
  const charCount = estimateChars(details) + text.length;

  if (params.toolName === 'web_search' && params.config.webSearch.enabled) {
    const payload = asRecord(details);
    const results = Array.isArray(payload?.results) ? payload.results : [];
    if (charCount < params.config.webSearch.thresholdChars && results.length <= params.config.webSearch.maxInlineResults) {
      return undefined;
    }
    return {
      summary: {
        tool: params.toolName,
        query: asOptionalString(payload?.query),
        provider: asOptionalString(payload?.provider),
        resultCount: results.length,
        topResults: results.slice(0, params.config.webSearch.maxInlineResults).map((item) => ({
          title: asOptionalString(asRecord(item)?.title),
          url: asOptionalString(asRecord(item)?.url),
          score: asNumber(asRecord(item)?.score),
          snippet: trim(asOptionalString(asRecord(item)?.snippet), params.config.webSearch.maxSnippetChars),
        })),
      },
      artifactPayload: {
        toolName: params.toolName,
        toolCallId: params.toolCallId,
        savedAt: new Date().toISOString(),
        originalMessage: params.message,
      },
    };
  }

  if ((params.toolName === 'sessions_history' || params.toolName === 'sessions_list') && params.config.sessions.enabled) {
    const payload = asRecord(details);
    const items = extractSessionItems(params.toolName, payload);
    if (charCount < params.config.sessions.thresholdChars && items.length <= params.config.sessions.maxInlineItems) {
      return undefined;
    }
    return {
      summary: {
        tool: params.toolName,
        itemCount: items.length,
        items: items.slice(0, params.config.sessions.maxInlineItems),
      },
      artifactPayload: {
        toolName: params.toolName,
        toolCallId: params.toolCallId,
        savedAt: new Date().toISOString(),
        originalMessage: params.message,
      },
    };
  }

  if (params.toolName === 'feishu_bitable_app_table_record' && params.config.bitable.enabled) {
    const payload = asRecord(details);
    const records = Array.isArray(payload?.records) ? payload.records : [];
    if (charCount < params.config.bitable.thresholdChars && records.length <= params.config.bitable.maxInlineRecords) {
      return undefined;
    }
    return {
      summary: {
        tool: params.toolName,
        recordCount: records.length,
        sampleRecords: records.slice(0, params.config.bitable.maxInlineRecords).map((record) => {
          const row = asRecord(record);
          const fields = asRecord(row?.fields);
          return {
            recordId: asOptionalString(row?.record_id) ?? asOptionalString(row?.recordId),
            fieldNames: Object.keys(fields ?? {}).slice(0, params.config.bitable.maxFieldNames),
          };
        }),
      },
      artifactPayload: {
        toolName: params.toolName,
        toolCallId: params.toolCallId,
        savedAt: new Date().toISOString(),
        originalMessage: params.message,
      },
    };
  }

  if (params.toolName === 'read' && params.config.read.enabled && charCount >= params.config.read.thresholdChars) {
    return {
      summary: {
        tool: params.toolName,
        charCount,
        lineCount: countLines(text),
        preview: trim(text, params.config.read.previewChars),
      },
      artifactPayload: {
        toolName: params.toolName,
        toolCallId: params.toolCallId,
        savedAt: new Date().toISOString(),
        originalMessage: params.message,
      },
    };
  }

  if (params.toolName === 'exec' && params.config.exec.enabled && charCount >= params.config.exec.thresholdChars) {
    const payload = asRecord(details);
    return {
      summary: {
        tool: params.toolName,
        status: asOptionalString(payload?.status),
        exitCode: asNumber(payload?.exitCode),
        durationMs: asNumber(payload?.durationMs),
        cwd: asOptionalString(payload?.cwd),
        preview: trim(asOptionalString(payload?.aggregated) ?? text, params.config.exec.previewChars),
      },
      artifactPayload: {
        toolName: params.toolName,
        toolCallId: params.toolCallId,
        savedAt: new Date().toISOString(),
        originalMessage: params.message,
      },
    };
  }

  if (params.toolName === 'process' && params.config.process.enabled && charCount >= params.config.process.thresholdChars) {
    const payload = asRecord(details);
    return {
      summary: {
        tool: params.toolName,
        status: asOptionalString(payload?.status),
        sessionId: asOptionalString(payload?.sessionId),
        exitCode: asNumber(payload?.exitCode),
        name: asOptionalString(payload?.name),
        retryInMs: asNumber(payload?.retryInMs),
        preview: trim(asOptionalString(payload?.aggregated) ?? text, params.config.process.previewChars),
      },
      artifactPayload: {
        toolName: params.toolName,
        toolCallId: params.toolCallId,
        savedAt: new Date().toISOString(),
        originalMessage: params.message,
      },
    };
  }

  if (params.toolName === 'edit' && params.config.edit.enabled && charCount >= params.config.edit.thresholdChars) {
    const payload = asRecord(details);
    return {
      summary: {
        tool: params.toolName,
        firstChangedLine: asNumber(payload?.firstChangedLine),
        preview: trim(asOptionalString(payload?.diff) ?? text, params.config.edit.previewChars),
      },
      artifactPayload: {
        toolName: params.toolName,
        toolCallId: params.toolCallId,
        savedAt: new Date().toISOString(),
        originalMessage: params.message,
      },
    };
  }

  if (params.toolName === 'memory_search' && params.config.memorySearch.enabled) {
    const payload = asRecord(details);
    const results = Array.isArray(payload?.results) ? payload.results : [];
    if (
      charCount < params.config.memorySearch.thresholdChars &&
      results.length <= params.config.memorySearch.maxInlineResults
    ) {
      return undefined;
    }
    return {
      summary: {
        tool: params.toolName,
        provider: asOptionalString(payload?.provider),
        model: asOptionalString(payload?.model),
        resultCount: results.length,
        topResults: results.slice(0, params.config.memorySearch.maxInlineResults).map((item) =>
          summarizeMemorySearchResult(item, params.config.memorySearch.maxSnippetChars),
        ),
      },
      artifactPayload: {
        toolName: params.toolName,
        toolCallId: params.toolCallId,
        savedAt: new Date().toISOString(),
        originalMessage: params.message,
      },
    };
  }

  return undefined;
}

function extractSessionItems(toolName: string, payload: Record<string, unknown> | undefined): Array<Record<string, unknown>> {
  const source = toolName === 'sessions_history'
    ? (Array.isArray(payload?.messages) ? payload?.messages : [])
    : (Array.isArray(payload?.sessions) ? payload?.sessions : []);

  return source.map((item) => {
    const row = asRecord(item);
    if (toolName === 'sessions_history') {
      return {
        role: asOptionalString(row?.role),
        toolName: asOptionalString(row?.toolName) ?? asOptionalString(row?.tool_name),
        text: trim(extractMessageText(row), 180),
      };
    }
    return {
      sessionKey: asOptionalString(row?.sessionKey) ?? asOptionalString(row?.session_key),
      label: asOptionalString(row?.label),
      kind: asOptionalString(row?.kind),
      agentId: asOptionalString(row?.agentId) ?? asOptionalString(row?.agent_id),
      updatedAt: asOptionalString(row?.updatedAt) ?? asOptionalString(row?.updated_at),
    };
  });
}

function extractMessageText(row: Record<string, unknown> | undefined): string | undefined {
  if (!row) {
    return undefined;
  }
  const content = row.content;
  if (typeof content === 'string') {
    return content;
  }
  if (!Array.isArray(content)) {
    return asOptionalString(row.text);
  }
  return content
    .filter((item) => !!item && typeof item === 'object' && (item as { type?: unknown }).type === 'text')
    .map((item) => String((item as { text?: unknown }).text ?? ''))
    .join('\n') || asOptionalString(row.text);
}

function replaceToolResult(message: ToolResultMessage, text: string, details: Record<string, unknown>): ToolResultMessage {
  return {
    ...message,
    content: [{ type: 'text', text }],
    details,
  };
}

function isToolResultMessage(message: ToolResultMessage): boolean {
  return message.role === 'toolResult' || message.role === 'tool' || message.type === 'toolResult';
}

function resolveToolName(message: ToolResultMessage, fallback?: string): string | undefined {
  return normalizeToolName(fallback) ?? normalizeToolName(asOptionalString(message.toolName)) ?? normalizeToolName(asOptionalString(message.tool_name));
}

function normalizeToolName(value?: string): string | undefined {
  const trimmed = value?.trim().toLowerCase();
  return trimmed ? trimmed : undefined;
}

function getToolResultText(message: ToolResultMessage): string {
  const content = message.content;
  if (typeof content === 'string') {
    return content;
  }
  if (!Array.isArray(content)) {
    return '';
  }
  return content
    .filter((block) => !!block && typeof block === 'object' && (block as { type?: unknown }).type === 'text')
    .map((block) => String((block as { text?: unknown }).text ?? ''))
    .join('\n');
}

function estimateChars(value: unknown): number {
  if (typeof value === 'string') {
    return value.length;
  }
  if (value === undefined) {
    return 0;
  }
  try {
    return JSON.stringify(value)?.length ?? 0;
  } catch {
    return 100000;
  }
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function countLines(value: string): number {
  if (!value) {
    return 0;
  }
  return value.split('\n').length;
}

function trim(value: string | undefined, maxChars: number): string | undefined {
  if (!value) {
    return undefined;
  }
  return value.length <= maxChars ? value : `${value.slice(0, maxChars)}...`;
}

function summarizeMemorySearchResult(
  value: unknown,
  maxSnippetChars: number,
): Record<string, unknown> {
  const row = asRecord(value);
  if (!row) {
    return {};
  }
  return {
    title:
      asOptionalString(row.title) ??
      asOptionalString(row.label) ??
      asOptionalString(row.path) ??
      asOptionalString(row.filePath),
    path: asOptionalString(row.path) ?? asOptionalString(row.filePath),
    score: asNumber(row.score),
    snippet: trim(
      asOptionalString(row.snippet) ??
        asOptionalString(row.excerpt) ??
        asOptionalString(row.text),
      maxSnippetChars,
    ),
  };
}
