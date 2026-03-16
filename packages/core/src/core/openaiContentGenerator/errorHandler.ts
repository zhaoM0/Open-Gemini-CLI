/**
 * @license
 * Copyright 2025 Qwen
 * SPDX-License-Identifier: Apache-2.0
 */

import type { GenerateContentParameters } from '@google/genai';
import { createDebugLogger } from '../../utils/debugLogger.js';

const debugLogger = createDebugLogger('OPENAI_ERROR');

export interface RequestContext {
  userPromptId: string;
  model: string;
  authType: string;
  startTime: number;
  duration: number;
  isStreaming: boolean;
}

export interface ErrorHandler {
  handle(
    error: unknown,
    context: RequestContext,
    request: GenerateContentParameters,
  ): never;
  shouldSuppressErrorLogging(
    error: unknown,
    request: GenerateContentParameters,
  ): boolean;
}

export class EnhancedErrorHandler implements ErrorHandler {
  constructor(
    private shouldSuppressLogging: (
      error: unknown,
      request: GenerateContentParameters,
    ) => boolean = () => false,
  ) {}

  handle(
    error: unknown,
    context: RequestContext,
    request: GenerateContentParameters,
  ): never {
    const isTimeoutError = this.isTimeoutError(error);
    const classification = this.classifyError(error, isTimeoutError);
    const action = this.buildRecommendedAction(classification);
    const errorMessage = this.buildErrorMessage(error, context, isTimeoutError);

    // Allow subclasses to suppress error logging for specific scenarios
    if (!this.shouldSuppressErrorLogging(error, request)) {
      const logPrefix = context.isStreaming
        ? 'OpenAI API Streaming Error:'
        : 'OpenAI API Error:';
      debugLogger.error(
        logPrefix,
        `${errorMessage} | model=${context.model} promptId=${context.userPromptId} durationMs=${context.duration} classification=${classification} action=${action}`,
      );
    }

    // Provide helpful timeout-specific error message
    if (isTimeoutError) {
      throw new Error(
        `${errorMessage}\n\n${this.getTimeoutTroubleshootingTips(context)}`,
      );
    }

    throw error;
  }

  shouldSuppressErrorLogging(
    error: unknown,
    request: GenerateContentParameters,
  ): boolean {
    return this.shouldSuppressLogging(error, request);
  }

  private isTimeoutError(error: unknown): boolean {
    if (!error) return false;

    const errorMessage =
      error instanceof Error
        ? error.message.toLowerCase()
        : String(error).toLowerCase();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const errorCode = (error as any)?.code;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const errorType = (error as any)?.type;

    // Check for common timeout indicators
    return (
      errorMessage.includes('timeout') ||
      errorMessage.includes('timed out') ||
      errorMessage.includes('connection timeout') ||
      errorMessage.includes('request timeout') ||
      errorMessage.includes('read timeout') ||
      errorMessage.includes('etimedout') ||
      errorMessage.includes('esockettimedout') ||
      errorCode === 'ETIMEDOUT' ||
      errorCode === 'ESOCKETTIMEDOUT' ||
      errorType === 'timeout' ||
      errorMessage.includes('request timed out') ||
      errorMessage.includes('deadline exceeded')
    );
  }

  private buildErrorMessage(
    error: unknown,
    context: RequestContext,
    isTimeoutError: boolean,
  ): string {
    const durationSeconds = Math.round(context.duration / 1000);

    if (isTimeoutError) {
      const prefix = context.isStreaming
        ? 'Streaming request timeout'
        : 'Request timeout';
      return `${prefix} after ${durationSeconds}s. Try reducing input length or increasing timeout in config.`;
    }

    return error instanceof Error ? error.message : String(error);
  }

  private classifyError(error: unknown, isTimeoutError: boolean): string {
    if (isTimeoutError) {
      return 'timeout';
    }

    const message =
      error instanceof Error
        ? error.message.toLowerCase()
        : String(error).toLowerCase();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const status = (error as any)?.status;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const code = String((error as any)?.code ?? '').toLowerCase();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const type = String((error as any)?.type ?? '').toLowerCase();

    if (
      status === 400 &&
      (message.includes('context') ||
        message.includes('maximum context length') ||
        message.includes('too many tokens'))
    ) {
      return 'context_limit_exceeded';
    }

    if (
      code === 'context_length_exceeded' ||
      message.includes('maximum context length') ||
      message.includes('context window') ||
      message.includes('context length') ||
      message.includes('too many tokens') ||
      message.includes('prompt is too long')
    ) {
      return 'context_limit_exceeded';
    }

    if (
      status === 429 ||
      code === 'rate_limit_exceeded' ||
      type.includes('rate_limit') ||
      message.includes('rate limit') ||
      message.includes('too many requests') ||
      message.includes('quota') ||
      message.includes('tpm') ||
      message.includes('rpm')
    ) {
      return 'rate_limit';
    }

    if (
      status === 401 ||
      status === 403 ||
      code === 'invalid_api_key' ||
      message.includes('invalid api key') ||
      message.includes('authentication') ||
      message.includes('unauthorized') ||
      message.includes('forbidden')
    ) {
      return 'auth';
    }

    if (
      code === 'econnreset' ||
      code === 'econnrefused' ||
      code === 'enotfound' ||
      code === 'eai_again' ||
      message.includes('network') ||
      message.includes('connection error') ||
      message.includes('socket hang up')
    ) {
      return 'network';
    }

    if (typeof status === 'number' && status >= 500) {
      return 'server';
    }

    return 'unknown';
  }

  private buildRecommendedAction(classification: string): string {
    switch (classification) {
      case 'context_limit_exceeded':
        return 'reduce history or input size, lower max output tokens, then retry';
      case 'rate_limit':
        return 'retry with exponential backoff, reduce concurrency, and shrink large requests';
      case 'auth':
        return 'verify api key, base url, and model access before retrying';
      case 'network':
        return 'retry the request and verify proxy or network stability if it repeats';
      case 'server':
        return 'retry with backoff and capture this promptId if the provider keeps failing';
      case 'timeout':
        return 'reduce input size or increase contentGenerator.timeout before retrying';
      default:
        return 'inspect the latest request via /chat debug and review the F12 debug console';
    }
  }

  private getTimeoutTroubleshootingTips(context: RequestContext): string {
    const baseTitle = context.isStreaming
      ? 'Streaming timeout troubleshooting:'
      : 'Troubleshooting tips:';

    const baseTips = [
      '- Reduce input length or complexity',
      '- Increase timeout in config: contentGenerator.timeout',
      '- Check network connectivity',
    ];

    const streamingSpecificTips = context.isStreaming
      ? [
          '- Check network stability for streaming connections',
          '- Consider using non-streaming mode for very long inputs',
        ]
      : ['- Consider using streaming mode for long responses'];

    return `${baseTitle}\n${[...baseTips, ...streamingSpecificTips].join('\n')}`;
  }
}
