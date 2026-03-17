/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { authCommand } from './authCommand.js';
import { type CommandContext } from './types.js';
import { createMockCommandContext } from '../../test-utils/mockCommandContext.js';
import { SettingScope } from '../../config/settings.js';
import { AuthType } from '@google/gemini-cli-core';

vi.mock('@google/gemini-cli-core', async () => {
  const actual = await vi.importActual('@google/gemini-cli-core');
  return {
    ...actual,
    clearCachedCredentialFile: vi.fn().mockResolvedValue(undefined),
  };
});

describe('authCommand', () => {
  let mockContext: CommandContext;

  beforeEach(() => {
    delete process.env['OPENAI_API_KEY'];
    delete process.env['OPENAI_BASE_URL'];
    delete process.env['ANTHROPIC_API_KEY'];
    delete process.env['ANTHROPIC_BASE_URL'];

    mockContext = createMockCommandContext({
      services: {
        config: {
          getGeminiClient: vi.fn(),
          refreshAuth: vi.fn(),
          setModel: vi.fn(),
        },
      },
    });
    // Add setValue mock to settings
    mockContext.services.settings.setValue = vi.fn();
    vi.clearAllMocks();
  });

  it('should have subcommands: signin and signout', () => {
    expect(authCommand.subCommands).toBeDefined();
    expect(authCommand.subCommands).toHaveLength(2);
    expect(authCommand.subCommands?.[0]?.name).toBe('signin');
    expect(authCommand.subCommands?.[0]?.altNames).toContain('login');
    expect(authCommand.subCommands?.[1]?.name).toBe('signout');
    expect(authCommand.subCommands?.[1]?.altNames).toContain('logout');
  });

  it('should return a dialog action to open the auth dialog when called with no args', async () => {
    if (!authCommand.action) {
      throw new Error('The auth command must have an action.');
    }

    const result = await authCommand.action(mockContext, '');

    expect(result).toEqual({
      type: 'dialog',
      dialog: 'auth',
    });
  });

  it('should have the correct name and description', () => {
    expect(authCommand.name).toBe('auth');
    expect(authCommand.description).toBe('Manage authentication');
  });

  describe('auth login subcommand', () => {
    it('should return auth dialog action', () => {
      const loginCommand = authCommand.subCommands?.[0];
      expect(loginCommand?.name).toBe('login');
      const result = loginCommand!.action!(mockContext, '');
      expect(result).toEqual({ type: 'dialog', dialog: 'auth' });
    });

    it('should support openai login with api_key/base_url/model_name arguments', async () => {
      const loginCommand = authCommand.subCommands?.[0];
      const result = await loginCommand!.action!(
        mockContext,
        'openai --api-key test-openai-key --base-url https://openai.local/v1 --model-name gpt-4.1',
      );

      expect(mockContext.services.settings.setValue).toHaveBeenCalledWith(
        SettingScope.User,
        'security.auth.selectedType',
        AuthType.USE_OPENAI,
      );
      expect(mockContext.services.settings.setValue).toHaveBeenCalledWith(
        SettingScope.User,
        'security.auth.openai',
        {
          apiKey: 'test-openai-key',
          baseUrl: 'https://openai.local/v1',
          modelName: 'gpt-4.1',
        },
      );
      expect(mockContext.services.config?.setModel).toHaveBeenCalledWith(
        'gpt-4.1',
        false,
      );
      expect(mockContext.services.config?.refreshAuth).toHaveBeenCalledWith(
        AuthType.USE_OPENAI,
        'test-openai-key',
        'https://openai.local/v1',
      );
      expect(process.env['OPENAI_API_KEY']).toBe('test-openai-key');
      expect(process.env['OPENAI_BASE_URL']).toBe('https://openai.local/v1');
      expect(process.env['OPENAI_MODEL_NAME']).toBe('gpt-4.1');
      expect(result).toEqual({
        type: 'message',
        messageType: 'info',
        content:
          'Authentication updated (auth=openai, api_key=***, base_url=https://openai.local/v1, model_name=gpt-4.1).',
      });
    });

    it('should support underscore-style options', async () => {
      const loginCommand = authCommand.subCommands?.[0];
      const result = await loginCommand!.action!(
        mockContext,
        'anthropic --api_key test-anthropic-key --base_url https://anthropic.local/v1 --model_name claude-3-7-sonnet',
      );

      expect(mockContext.services.settings.setValue).toHaveBeenCalledWith(
        SettingScope.User,
        'security.auth.selectedType',
        AuthType.USE_ANTHROPIC,
      );
      expect(mockContext.services.settings.setValue).toHaveBeenCalledWith(
        SettingScope.User,
        'security.auth.anthropic',
        {
          apiKey: 'test-anthropic-key',
          baseUrl: 'https://anthropic.local/v1',
          modelName: 'claude-3-7-sonnet',
        },
      );
      expect(mockContext.services.config?.refreshAuth).toHaveBeenCalledWith(
        AuthType.USE_ANTHROPIC,
        'test-anthropic-key',
        'https://anthropic.local/v1',
      );
      expect(process.env['ANTHROPIC_MODEL_NAME']).toBe('claude-3-7-sonnet');
      expect(result).toEqual({
        type: 'message',
        messageType: 'info',
        content:
          'Authentication updated (auth=anthropic, api_key=***, base_url=https://anthropic.local/v1, model_name=claude-3-7-sonnet).',
      });
    });

    it('should return error message for unknown provider', async () => {
      const loginCommand = authCommand.subCommands?.[0];
      const result = await loginCommand!.action!(
        mockContext,
        'invalid-provider',
      );

      expect(result).toEqual(
        expect.objectContaining({
          type: 'message',
          messageType: 'error',
        }),
      );
      if (result?.type === 'message') {
        expect(result.content).toContain('Unknown auth provider');
      }
    });

    it('should return error message for missing --api-key value', async () => {
      const loginCommand = authCommand.subCommands?.[0];
      const result = await loginCommand!.action!(
        mockContext,
        'openai --api-key --base-url https://openai.local/v1',
      );

      expect(result).toEqual({
        type: 'message',
        messageType: 'error',
        content: 'Missing value for --api-key.',
      });
    });
  });

  describe('auth signout subcommand', () => {
    it('should clear cached credentials', async () => {
      const logoutCommand = authCommand.subCommands?.[1];
      expect(logoutCommand?.name).toBe('signout');

      const { clearCachedCredentialFile } = await import(
        '@google/gemini-cli-core'
      );

      await logoutCommand!.action!(mockContext, '');

      expect(clearCachedCredentialFile).toHaveBeenCalledOnce();
    });

    it('should clear selectedAuthType setting', async () => {
      const logoutCommand = authCommand.subCommands?.[1];

      await logoutCommand!.action!(mockContext, '');

      expect(mockContext.services.settings.setValue).toHaveBeenCalledWith(
        SettingScope.User,
        'security.auth.selectedType',
        undefined,
      );
    });

    it('should strip thoughts from history', async () => {
      const logoutCommand = authCommand.subCommands?.[1];
      const mockStripThoughts = vi.fn();
      const mockClient = {
        stripThoughtsFromHistory: mockStripThoughts,
      } as unknown as ReturnType<
        NonNullable<typeof mockContext.services.config>['getGeminiClient']
      >;

      if (mockContext.services.config) {
        mockContext.services.config.getGeminiClient = vi.fn(() => mockClient);
      }

      await logoutCommand!.action!(mockContext, '');

      expect(mockStripThoughts).toHaveBeenCalled();
    });

    it('should return logout action to signal explicit state change', async () => {
      const logoutCommand = authCommand.subCommands?.[1];
      const result = await logoutCommand!.action!(mockContext, '');

      expect(result).toEqual({ type: 'logout' });
    });

    it('should handle missing config gracefully', async () => {
      const logoutCommand = authCommand.subCommands?.[1];
      mockContext.services.config = null;

      const result = await logoutCommand!.action!(mockContext, '');

      expect(result).toEqual({ type: 'logout' });
    });
  });
});
