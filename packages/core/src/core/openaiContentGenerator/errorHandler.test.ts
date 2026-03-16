/**
 * @license
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GenerateContentParameters } from '@google/genai';
import { EnhancedErrorHandler } from './errorHandler.js';

const { mockScopedLogger } = vi.hoisted(() => ({
  mockScopedLogger: {
    debug: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    log: vi.fn(),
  },
}));

vi.mock('../../utils/debugLogger.js', () => ({
  createDebugLogger: vi.fn(() => mockScopedLogger),
}));

describe('EnhancedErrorHandler', () => {
  const request: GenerateContentParameters = {
    model: 'gpt-4.1',
    contents: [{ role: 'user', parts: [{ text: 'hello' }] }],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('logs context limit guidance to the debug console', () => {
    const handler = new EnhancedErrorHandler();
    const error = Object.assign(new Error('maximum context length exceeded'), {
      status: 400,
      code: 'context_length_exceeded',
    });

    expect(() =>
      handler.handle(
        error,
        {
          userPromptId: 'prompt-1',
          model: 'gpt-4.1',
          authType: 'openai',
          startTime: 0,
          duration: 1200,
          isStreaming: false,
        },
        request,
      ),
    ).toThrow('maximum context length exceeded');

    expect(mockScopedLogger.error).toHaveBeenCalledWith(
      'OpenAI API Error:',
      expect.stringContaining('classification=context_limit_exceeded'),
    );
    expect(mockScopedLogger.error).toHaveBeenCalledWith(
      'OpenAI API Error:',
      expect.stringContaining('action=reduce history or input size'),
    );
  });
});
