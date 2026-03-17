/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  OpenDialogActionReturn,
  SlashCommand,
  LogoutActionReturn,
  SlashCommandActionReturn,
  CommandContext,
} from './types.js';
import { CommandKind } from './types.js';
import {
  AuthType,
  clearCachedCredentialFile,
  getErrorMessage,
  type MessageActionReturn,
} from '@google/gemini-cli-core';
import { SettingScope } from '../../config/settings.js';

type ParsedAuthLoginArgs = {
  authType: AuthType;
  apiKey?: string;
  baseUrl?: string;
  modelName?: string;
};

function getAuthTypeFromToken(token: string): AuthType | undefined {
  const normalized = token.trim().toLowerCase();
  switch (normalized) {
    case 'oauth':
    case 'google':
    case 'login-with-google':
      return AuthType.LOGIN_WITH_GOOGLE;
    case 'gemini':
    case 'gemini-api-key':
      return AuthType.USE_GEMINI;
    case 'openai':
      return AuthType.USE_OPENAI;
    case 'anthropic':
      return AuthType.USE_ANTHROPIC;
    case 'vertex':
    case 'vertex-ai':
      return AuthType.USE_VERTEX_AI;
    case 'adc':
    case 'compute-adc':
    case 'compute-default-credentials':
      return AuthType.COMPUTE_ADC;
    default:
      return undefined;
  }
}

function getEnvVarNames(authType: AuthType): {
  apiKeyVar?: string;
  baseUrlVar?: string;
  modelNameVar?: string;
} {
  switch (authType) {
    case AuthType.USE_GEMINI:
      return { apiKeyVar: 'GEMINI_API_KEY' };
    case AuthType.USE_OPENAI:
      return {
        apiKeyVar: 'OPENAI_API_KEY',
        baseUrlVar: 'OPENAI_BASE_URL',
        modelNameVar: 'OPENAI_MODEL_NAME',
      };
    case AuthType.USE_ANTHROPIC:
      return {
        apiKeyVar: 'ANTHROPIC_API_KEY',
        baseUrlVar: 'ANTHROPIC_BASE_URL',
        modelNameVar: 'ANTHROPIC_MODEL_NAME',
      };
    case AuthType.USE_VERTEX_AI:
      return { apiKeyVar: 'GOOGLE_API_KEY' };
    default:
      return {};
  }
}

function usageText(): string {
  return (
    'Usage: /auth login <provider> [--api-key <api_key>] [--base-url <base_url>] [--model-name <model_name>]\n' +
    'Providers: oauth|google, gemini, openai, anthropic, vertex, adc'
  );
}

function parseAuthLoginArgs(
  rawArgs: string,
): ParsedAuthLoginArgs | { error: string } | null {
  const args = rawArgs.trim();
  if (!args) {
    return null;
  }

  const parts = args.split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return null;
  }

  const authType = getAuthTypeFromToken(parts[0]);
  if (!authType) {
    return { error: `Unknown auth provider: "${parts[0]}".\n${usageText()}` };
  }

  const parsed: ParsedAuthLoginArgs = { authType };
  let i = 1;
  while (i < parts.length) {
    const part = parts[i];
    const [rawKey, inlineValue] = part.split('=', 2);
    const key = rawKey.toLowerCase();

    const consumeValue = (): string | undefined => {
      if (inlineValue !== undefined) {
        if (inlineValue.trim() === '') {
          return undefined;
        }
        return inlineValue;
      }
      const value = parts[i + 1];
      if (!value || value.startsWith('--')) {
        return undefined;
      }
      i += 1;
      return value;
    };

    if (key === '--api-key' || key === '--api_key') {
      const value = consumeValue();
      if (!value) {
        return { error: 'Missing value for --api-key.' };
      }
      parsed.apiKey = value;
      i += 1;
      continue;
    }

    if (key === '--base-url' || key === '--base_url') {
      const value = consumeValue();
      if (!value) {
        return { error: 'Missing value for --base-url.' };
      }
      parsed.baseUrl = value;
      i += 1;
      continue;
    }

    if (key === '--model-name' || key === '--model_name') {
      const value = consumeValue();
      if (!value) {
        return { error: 'Missing value for --model-name.' };
      }
      parsed.modelName = value;
      i += 1;
      continue;
    }

    return { error: `Unknown option: "${part}".\n${usageText()}` };
  }

  return parsed;
}

async function loginWithArgs(
  context: CommandContext,
  parsed: ParsedAuthLoginArgs,
): Promise<MessageActionReturn> {
  const { config, settings } = context.services;
  if (!config) {
    return {
      type: 'message',
      messageType: 'error',
      content: 'Config not loaded.',
    };
  }

  if (parsed.modelName) {
    // Persist model_name to settings so it survives restarts.
    config.setModel(parsed.modelName, false);
  }

  const envNames = getEnvVarNames(parsed.authType);
  if (parsed.apiKey && envNames.apiKeyVar) {
    process.env[envNames.apiKeyVar] = parsed.apiKey;
  }
  if (parsed.baseUrl && envNames.baseUrlVar) {
    process.env[envNames.baseUrlVar] = parsed.baseUrl;
  }
  if (parsed.modelName && envNames.modelNameVar) {
    process.env[envNames.modelNameVar] = parsed.modelName;
  }

  await clearCachedCredentialFile();
  settings.setValue(
    SettingScope.User,
    'security.auth.selectedType',
    parsed.authType,
  );
  if (
    parsed.authType === AuthType.USE_OPENAI ||
    parsed.authType === AuthType.USE_ANTHROPIC
  ) {
    const providerConfigPath =
      parsed.authType === AuthType.USE_OPENAI
        ? 'security.auth.openai'
        : 'security.auth.anthropic';
    settings.setValue(SettingScope.User, providerConfigPath, {
      apiKey: parsed.apiKey,
      baseUrl: parsed.baseUrl,
      modelName: parsed.modelName,
    });
    settings.setValue(
      SettingScope.User,
      'security.auth.providerConfig',
      undefined,
    );
    settings.setValue(
      SettingScope.User,
      'security.auth.openaiApiKey',
      undefined,
    );
    settings.setValue(
      SettingScope.User,
      'security.auth.openaiBaseUrl',
      undefined,
    );
    settings.setValue(
      SettingScope.User,
      'security.auth.openaiModelName',
      undefined,
    );
    settings.setValue(
      SettingScope.User,
      'security.auth.anthropicApiKey',
      undefined,
    );
    settings.setValue(
      SettingScope.User,
      'security.auth.anthropicBaseUrl',
      undefined,
    );
    settings.setValue(
      SettingScope.User,
      'security.auth.anthropicModelName',
      undefined,
    );
  }
  await config.refreshAuth(parsed.authType, parsed.apiKey, parsed.baseUrl);

  const details: string[] = [`auth=${parsed.authType}`];
  if (parsed.apiKey) {
    details.push('api_key=***');
  }
  if (parsed.baseUrl) {
    details.push(`base_url=${parsed.baseUrl}`);
  }
  if (parsed.modelName) {
    details.push(`model_name=${parsed.modelName}`);
  }

  return {
    type: 'message',
    messageType: 'info',
    content: `Authentication updated (${details.join(', ')}).`,
  };
}

const authLoginCommand: SlashCommand = {
  name: 'signin',
  altNames: ['login'],
  description: 'Sign in or change the authentication method',
  kind: CommandKind.BUILT_IN,
  autoExecute: true,
  action: async (
    context,
    args,
  ): Promise<OpenDialogActionReturn | SlashCommandActionReturn> => {
    const parsed = parseAuthLoginArgs(args);
    if (parsed === null) {
      return {
        type: 'dialog',
        dialog: 'auth',
      };
    }
    if ('error' in parsed) {
      return {
        type: 'message',
        messageType: 'error',
        content: parsed.error,
      };
    }

    try {
      return await loginWithArgs(context, parsed);
    } catch (error) {
      return {
        type: 'message',
        messageType: 'error',
        content: `Failed to update authentication: ${getErrorMessage(error)}`,
      };
    }
  },
};

const authLogoutCommand: SlashCommand = {
  name: 'signout',
  altNames: ['logout'],
  description: 'Sign out and clear all cached credentials',
  kind: CommandKind.BUILT_IN,
  action: async (context, _args): Promise<LogoutActionReturn> => {
    await clearCachedCredentialFile();
    // Clear the selected auth type so user sees the auth selection menu
    context.services.settings.setValue(
      SettingScope.User,
      'security.auth.selectedType',
      undefined,
    );
    // Strip thoughts from history instead of clearing completely
    context.services.config?.getGeminiClient()?.stripThoughtsFromHistory();
    // Return logout action to signal explicit state change
    return {
      type: 'logout',
    };
  },
};

export const authCommand: SlashCommand = {
  name: 'auth',
  description: 'Manage authentication',
  kind: CommandKind.BUILT_IN,
  subCommands: [authLoginCommand, authLogoutCommand],
  action: (context, args) =>
    // Default to login if no subcommand is provided
    authLoginCommand.action!(context, args),
};
