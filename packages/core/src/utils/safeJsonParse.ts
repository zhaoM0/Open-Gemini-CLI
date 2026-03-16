/**
 * @license
 * Copyright 2025 Qwen
 * SPDX-License-Identifier: Apache-2.0
 */

import { createDebugLogger } from './debugLogger.js';

const debugLogger = createDebugLogger('JSON_PARSE');

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Safely parse JSON string with a lightweight malformed-JSON fallback.
 * This function attempts to parse JSON normally first, and if that fails,
 * it applies a small normalization pass for common JSON-ish payload issues.
 *
 * @param jsonString - The JSON string to parse
 * @param fallbackValue - The value to return if parsing fails completely
 * @returns The parsed object or the fallback value
 */
export function safeJsonParse<T = Record<string, unknown>>(
  jsonString: string,
): T | undefined;
export function safeJsonParse<T>(jsonString: string, fallbackValue: T): T;
export function safeJsonParse<T = Record<string, unknown>>(
  jsonString: string,
  fallbackValue?: T,
): T | undefined {
  if (!jsonString || typeof jsonString !== 'string') {
    return fallbackValue;
  }

  try {
    // First attempt: try normal JSON.parse
    return JSON.parse(jsonString) as T;
  } catch (error) {
    try {
      // Lightweight fallback for common malformed payloads without external deps.
      const repairedJson = jsonString
        .trim()
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '')
        .replace(/,\s*([}\]])/g, '$1');
      const normalizedKeys = repairedJson.replace(
        /([{,]\s*)([A-Za-z_$][\w$-]*)(\s*:)/g,
        '$1"$2"$3',
      );
      const normalizedQuotes = normalizedKeys.replace(
        /'([^'\\]*(?:\\.[^'\\]*)*)'/g,
        (_, inner: string) => `"${inner.replace(/"/g, '\\"')}"`,
      );
      return JSON.parse(normalizedQuotes) as T;
    } catch (repairError) {
      debugLogger.error('Failed to parse JSON with fallback repair:', {
        originalError: error,
        repairError,
        jsonString,
      });
      return fallbackValue;
    }
  }
}

export function safeJsonParseObject(
  jsonString: string,
  fallbackValue: Record<string, unknown> = {},
): Record<string, unknown> {
  const parsed = safeJsonParse<unknown>(jsonString, fallbackValue);
  return isRecord(parsed) ? parsed : fallbackValue;
}
