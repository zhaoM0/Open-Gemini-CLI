/**
 * @license
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  CountTokensParameters,
  GenerateContentParameters,
} from '@google/genai';

type TokenRequest = CountTokensParameters | GenerateContentParameters;

export class RequestTokenEstimator {
  async calculateTokens(request: TokenRequest): Promise<{
    totalTokens: number;
  }> {
    const serialized = JSON.stringify(request.contents ?? '');
    return {
      totalTokens: Math.ceil(serialized.length / 4),
    };
  }

  dispose(): void {}
}
