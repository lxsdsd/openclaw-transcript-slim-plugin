import { normalizeConfig } from './src/config.js';
import { applyTranscriptSlimPolicy } from './src/slim.js';

type PluginApi = {
  on: (
    hookName: string,
    handler: (event: unknown, ctx: unknown) => unknown,
    opts?: { priority?: number },
  ) => void;
  pluginConfig?: unknown;
};

const plugin = {
  id: 'transcript-slim',
  name: 'Transcript Slim',
  description: 'Slims bulky structured tool results before they are persisted to session transcripts.',
  register(api: PluginApi) {
    const config = normalizeConfig(api.pluginConfig);
    api.on(
      'tool_result_persist',
      (event) =>
        applyTranscriptSlimPolicy({
          message: (event as { message?: Record<string, unknown> }).message ?? {},
          toolName: (event as { toolName?: string }).toolName,
          toolCallId: (event as { toolCallId?: string }).toolCallId,
          config,
        }),
      { priority: 40 },
    );
  },
};

export default plugin;
