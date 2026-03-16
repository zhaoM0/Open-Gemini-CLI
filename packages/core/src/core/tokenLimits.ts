/**
 * @license
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

type Model = string;
type TokenCount = number;

export const DEFAULT_TOKEN_LIMIT: TokenCount = 131_072;

function normalize(model: string): string {
  let value = (model ?? '').toLowerCase().trim();
  value = value.replace(/^.*\//, '');
  value = value.split('|').pop() ?? value;
  value = value.split(':').pop() ?? value;
  value = value.replace(/\s+/g, '-');
  value = value.replace(/-preview/g, '');
  value = value.replace(
    /-(?:\d{4,}|\d+x\d+b|v\d+(?:\.\d+)*|(?<=-[^-]+-)\d+(?:\.\d+)+|latest|exp)$/g,
    '',
  );
  value = value.replace(/-(?:\d?bit|int[48]|bf16|fp16|q[45]|quantized)$/g, '');
  return value;
}

const PATTERNS: Array<[RegExp, TokenCount]> = [
  [/^gemini-3/, 1_000_000],
  [/^gemini-/, 1_000_000],
  [/^gpt-5/, 400_000],
  [/^gpt-/, 131_072],
  [/^o\d/, 200_000],
  [/^claude-/, 200_000],
  [/^qwen3-coder-plus/, 1_000_000],
  [/^qwen3-coder-flash/, 1_000_000],
  [/^qwen3\.5-plus/, 1_000_000],
  [/^qwen-plus-latest$/, 1_000_000],
  [/^qwen-flash-latest$/, 1_000_000],
  [/^qwen/, 262_144],
  [/^deepseek/, 131_072],
];

export function tokenLimit(model: Model): TokenCount {
  const normalized = normalize(model);
  for (const [regex, limit] of PATTERNS) {
    if (regex.test(normalized)) {
      return limit;
    }
  }
  return DEFAULT_TOKEN_LIMIT;
}
