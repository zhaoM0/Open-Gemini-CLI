/**
 * @license
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type React from 'react';
import { useCallback, useState } from 'react';
import { Box, Text } from 'ink';
import { AuthType } from '@google/gemini-cli-core';
import { theme } from '../semantic-colors.js';
import { TextInput } from '../components/shared/TextInput.js';
import { useTextBuffer } from '../components/shared/text-buffer.js';
import { useUIState } from '../contexts/UIStateContext.js';
import { useKeypress } from '../hooks/useKeypress.js';
import { useKeyMatchers } from '../hooks/useKeyMatchers.js';
import { Command } from '../key/keyMatchers.js';

export interface ProviderAuthConfigPayload {
  apiKey: string;
  baseUrl?: string;
  modelName?: string;
}

interface ApiProviderAuthDialogProps {
  authType: AuthType.USE_OPENAI | AuthType.USE_ANTHROPIC;
  onSubmit: (payload: ProviderAuthConfigPayload) => void;
  onCancel: () => void;
  error?: string | null;
  defaultApiKey?: string;
  defaultBaseUrl?: string;
  defaultModelName?: string;
}

type ActiveField = 0 | 1 | 2;

function getProviderName(
  authType: AuthType.USE_OPENAI | AuthType.USE_ANTHROPIC,
) {
  return authType === AuthType.USE_OPENAI ? 'OpenAI' : 'Anthropic';
}

function getProviderHelpUrl(
  authType: AuthType.USE_OPENAI | AuthType.USE_ANTHROPIC,
): string {
  return authType === AuthType.USE_OPENAI
    ? 'https://platform.openai.com/api-keys'
    : 'https://console.anthropic.com/settings/keys';
}

export function ApiProviderAuthDialog({
  authType,
  onSubmit,
  onCancel,
  error,
  defaultApiKey = '',
  defaultBaseUrl = '',
  defaultModelName = '',
}: ApiProviderAuthDialogProps): React.JSX.Element {
  const { terminalWidth } = useUIState();
  const viewportWidth = terminalWidth - 8;
  const providerName = getProviderName(authType);
  const keyMatchers = useKeyMatchers();

  const [activeField, setActiveField] = useState<ActiveField>(0);

  const apiKeyBuffer = useTextBuffer({
    initialText: defaultApiKey,
    initialCursorOffset: defaultApiKey.length,
    viewport: { width: viewportWidth, height: 1 },
    inputFilter: (text) => text.replace(/[\r\n]/g, ''),
    singleLine: true,
  });
  const baseUrlBuffer = useTextBuffer({
    initialText: defaultBaseUrl,
    initialCursorOffset: defaultBaseUrl.length,
    viewport: { width: viewportWidth, height: 1 },
    inputFilter: (text) => text.replace(/[\r\n]/g, ''),
    singleLine: true,
  });
  const modelNameBuffer = useTextBuffer({
    initialText: defaultModelName,
    initialCursorOffset: defaultModelName.length,
    viewport: { width: viewportWidth, height: 1 },
    inputFilter: (text) => text.replace(/[\r\n]/g, ''),
    singleLine: true,
  });

  const submitAll = () => {
    onSubmit({
      apiKey: apiKeyBuffer.text.trim(),
      baseUrl: baseUrlBuffer.text.trim() || undefined,
      modelName: modelNameBuffer.text.trim() || undefined,
    });
  };

  const moveActiveField = useCallback((direction: 'up' | 'down') => {
    setActiveField((currentField) => {
      if (direction === 'up') {
        switch (currentField) {
          case 2:
            return 1;
          case 1:
            return 0;
          default:
            return 0;
        }
      }

      switch (currentField) {
        case 0:
          return 1;
        case 1:
          return 2;
        default:
          return 2;
      }
    });
  }, []);

  useKeypress(
    (key) => {
      if (keyMatchers[Command.DIALOG_NAVIGATION_UP](key)) {
        moveActiveField('up');
        return true;
      }

      if (keyMatchers[Command.DIALOG_NAVIGATION_DOWN](key)) {
        moveActiveField('down');
        return true;
      }

      return false;
    },
    { isActive: true },
  );

  return (
    <Box
      borderStyle="round"
      borderColor={theme.ui.focus}
      flexDirection="column"
      padding={1}
      width="100%"
    >
      <Text bold color={theme.text.primary}>
        Configure {providerName}
      </Text>
      <Box marginTop={1} flexDirection="column">
        <Text color={theme.text.primary}>
          Enter your {providerName} API settings. These values will be saved to
          settings.json and applied to environment variables.
        </Text>
        <Text color={theme.text.secondary}>
          Get API key:{' '}
          <Text color={theme.text.link}>{getProviderHelpUrl(authType)}</Text>
        </Text>
      </Box>

      <Box marginTop={1} flexDirection="column">
        <Text color={theme.text.primary}>API Key</Text>
        <Box
          borderStyle="round"
          borderColor={
            activeField === 0 ? theme.ui.focus : theme.border.default
          }
          paddingX={1}
        >
          <TextInput
            buffer={apiKeyBuffer}
            onSubmit={() => setActiveField(1)}
            onCancel={onCancel}
            placeholder="Required"
            focus={activeField === 0}
          />
        </Box>
      </Box>

      <Box marginTop={1} flexDirection="column">
        <Text color={theme.text.primary}>Base URL</Text>
        <Box
          borderStyle="round"
          borderColor={
            activeField === 1 ? theme.ui.focus : theme.border.default
          }
          paddingX={1}
        >
          <TextInput
            buffer={baseUrlBuffer}
            onSubmit={() => setActiveField(2)}
            onCancel={onCancel}
            placeholder="Optional, e.g. https://api.openai.com/v1"
            focus={activeField === 1}
          />
        </Box>
      </Box>

      <Box marginTop={1} flexDirection="column">
        <Text color={theme.text.primary}>Model Name</Text>
        <Box
          borderStyle="round"
          borderColor={
            activeField === 2 ? theme.ui.focus : theme.border.default
          }
          paddingX={1}
        >
          <TextInput
            buffer={modelNameBuffer}
            onSubmit={submitAll}
            onCancel={onCancel}
            placeholder="Optional, e.g. gpt-4.1 / claude-3-7-sonnet"
            focus={activeField === 2}
          />
        </Box>
      </Box>

      {error && (
        <Box marginTop={1}>
          <Text color={theme.status.error}>{error}</Text>
        </Box>
      )}

      <Box marginTop={1}>
        <Text color={theme.text.secondary}>
          (Press Enter or ↓ to move next, ↑ to move previous, submit on the last
          field, Esc to cancel)
        </Text>
      </Box>
    </Box>
  );
}
