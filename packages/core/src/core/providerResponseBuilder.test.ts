/**
 * @license
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { AnthropicContentConverter } from './anthropicContentGenerator/converter.js';
import { OpenAIContentConverter } from './openaiContentGenerator/converter.js';

const functionCall = {
  id: 'call-1',
  name: 'list_files',
  args: { path: '.' },
};

describe('provider response builders', () => {
  it('builds OpenAI responses without assigning to the SDK functionCalls getter', () => {
    const converter = new OpenAIContentConverter('test-model');
    const response = converter.convertOpenAIResponseToGemini({
      id: 'resp-1',
      created: 1,
      choices: [
        {
          finish_reason: 'stop',
          message: {
            content: '',
            tool_calls: [
              {
                id: functionCall.id,
                type: 'function',
                function: {
                  name: functionCall.name,
                  arguments: JSON.stringify(functionCall.args),
                },
              },
            ],
          },
        },
      ],
    } as never);

    expect(response.functionCalls).toEqual([functionCall]);
  });

  it('builds Anthropic responses without assigning to the SDK functionCalls getter', () => {
    const converter = new AnthropicContentConverter('test-model');
    const response = converter.convertAnthropicResponseToGemini({
      id: 'resp-2',
      model: 'claude-test',
      stop_reason: 'tool_use',
      content: [
        {
          type: 'tool_use',
          id: functionCall.id,
          name: functionCall.name,
          input: functionCall.args,
        },
      ],
    } as never);

    expect(response.functionCalls).toEqual([functionCall]);
  });
});
