import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function writeArtifactSync(params: {
  artifactRoot?: string;
  toolName: string;
  payload: unknown;
}): string {
  const baseDir = resolveArtifactBaseDir(params.artifactRoot);
  const toolDir = path.join(baseDir, safeSegment(params.toolName || 'unknown'));
  fs.mkdirSync(toolDir, { recursive: true });
  const payloadJson = JSON.stringify(params.payload, null, 2);
  const hash = crypto.createHash('sha1').update(payloadJson).digest('hex').slice(0, 12);
  const filePath = path.join(toolDir, `${Date.now()}-${hash}.json`);
  fs.writeFileSync(filePath, payloadJson, 'utf8');
  return filePath;
}

function resolveArtifactBaseDir(artifactRoot?: string): string {
  if (artifactRoot && path.isAbsolute(artifactRoot)) {
    return artifactRoot;
  }
  return path.join(os.homedir(), '.openclaw', 'artifacts', 'transcript-slim');
}

function safeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, '-');
}
