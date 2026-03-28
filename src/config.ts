export type ToolRule = {
  enabled: boolean;
  thresholdChars: number;
};

export type TextToolRule = ToolRule & {
  previewChars: number;
};

export type TranscriptSlimConfig = {
  artifactRoot?: string;
  webSearch: ToolRule & {
    maxInlineResults: number;
    maxSnippetChars: number;
  };
  sessions: ToolRule & {
    maxInlineItems: number;
  };
  bitable: ToolRule & {
    maxInlineRecords: number;
    maxFieldNames: number;
  };
  read: TextToolRule;
  exec: TextToolRule;
  process: TextToolRule;
  edit: TextToolRule;
  memorySearch: ToolRule & {
    maxInlineResults: number;
    maxSnippetChars: number;
  };
};

const DEFAULTS: TranscriptSlimConfig = {
  webSearch: {
    enabled: true,
    thresholdChars: 2200,
    maxInlineResults: 4,
    maxSnippetChars: 180,
  },
  sessions: {
    enabled: true,
    thresholdChars: 3200,
    maxInlineItems: 4,
  },
  bitable: {
    enabled: true,
    thresholdChars: 2600,
    maxInlineRecords: 3,
    maxFieldNames: 8,
  },
  read: {
    enabled: true,
    thresholdChars: 1800,
    previewChars: 320,
  },
  exec: {
    enabled: true,
    thresholdChars: 1800,
    previewChars: 320,
  },
  process: {
    enabled: true,
    thresholdChars: 1600,
    previewChars: 320,
  },
  edit: {
    enabled: true,
    thresholdChars: 1800,
    previewChars: 320,
  },
  memorySearch: {
    enabled: true,
    thresholdChars: 2200,
    maxInlineResults: 3,
    maxSnippetChars: 180,
  },
};

export function normalizeConfig(raw: unknown): TranscriptSlimConfig {
  const root = isRecord(raw) ? raw : {};
  return {
    artifactRoot: asOptionalString(root.artifactRoot),
    webSearch: {
      enabled: asOptionalBoolean(root.webSearch?.enabled) ?? DEFAULTS.webSearch.enabled,
      thresholdChars:
        asOptionalPositiveNumber(root.webSearch?.thresholdChars) ?? DEFAULTS.webSearch.thresholdChars,
      maxInlineResults:
        asOptionalPositiveNumber(root.webSearch?.maxInlineResults) ?? DEFAULTS.webSearch.maxInlineResults,
      maxSnippetChars:
        asOptionalPositiveNumber(root.webSearch?.maxSnippetChars) ?? DEFAULTS.webSearch.maxSnippetChars,
    },
    sessions: {
      enabled: asOptionalBoolean(root.sessions?.enabled) ?? DEFAULTS.sessions.enabled,
      thresholdChars:
        asOptionalPositiveNumber(root.sessions?.thresholdChars) ?? DEFAULTS.sessions.thresholdChars,
      maxInlineItems:
        asOptionalPositiveNumber(root.sessions?.maxInlineItems) ?? DEFAULTS.sessions.maxInlineItems,
    },
    bitable: {
      enabled: asOptionalBoolean(root.bitable?.enabled) ?? DEFAULTS.bitable.enabled,
      thresholdChars:
        asOptionalPositiveNumber(root.bitable?.thresholdChars) ?? DEFAULTS.bitable.thresholdChars,
      maxInlineRecords:
        asOptionalPositiveNumber(root.bitable?.maxInlineRecords) ?? DEFAULTS.bitable.maxInlineRecords,
      maxFieldNames:
        asOptionalPositiveNumber(root.bitable?.maxFieldNames) ?? DEFAULTS.bitable.maxFieldNames,
    },
    read: {
      enabled: asOptionalBoolean(root.read?.enabled) ?? DEFAULTS.read.enabled,
      thresholdChars:
        asOptionalPositiveNumber(root.read?.thresholdChars) ?? DEFAULTS.read.thresholdChars,
      previewChars:
        asOptionalPositiveNumber(root.read?.previewChars) ?? DEFAULTS.read.previewChars,
    },
    exec: {
      enabled: asOptionalBoolean(root.exec?.enabled) ?? DEFAULTS.exec.enabled,
      thresholdChars:
        asOptionalPositiveNumber(root.exec?.thresholdChars) ?? DEFAULTS.exec.thresholdChars,
      previewChars:
        asOptionalPositiveNumber(root.exec?.previewChars) ?? DEFAULTS.exec.previewChars,
    },
    process: {
      enabled: asOptionalBoolean(root.process?.enabled) ?? DEFAULTS.process.enabled,
      thresholdChars:
        asOptionalPositiveNumber(root.process?.thresholdChars) ?? DEFAULTS.process.thresholdChars,
      previewChars:
        asOptionalPositiveNumber(root.process?.previewChars) ?? DEFAULTS.process.previewChars,
    },
    edit: {
      enabled: asOptionalBoolean(root.edit?.enabled) ?? DEFAULTS.edit.enabled,
      thresholdChars:
        asOptionalPositiveNumber(root.edit?.thresholdChars) ?? DEFAULTS.edit.thresholdChars,
      previewChars:
        asOptionalPositiveNumber(root.edit?.previewChars) ?? DEFAULTS.edit.previewChars,
    },
    memorySearch: {
      enabled: asOptionalBoolean(root.memorySearch?.enabled) ?? DEFAULTS.memorySearch.enabled,
      thresholdChars:
        asOptionalPositiveNumber(root.memorySearch?.thresholdChars) ??
        DEFAULTS.memorySearch.thresholdChars,
      maxInlineResults:
        asOptionalPositiveNumber(root.memorySearch?.maxInlineResults) ??
        DEFAULTS.memorySearch.maxInlineResults,
      maxSnippetChars:
        asOptionalPositiveNumber(root.memorySearch?.maxSnippetChars) ??
        DEFAULTS.memorySearch.maxSnippetChars,
    },
  };
}

function isRecord(value: unknown): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function asOptionalBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

function asOptionalPositiveNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}
