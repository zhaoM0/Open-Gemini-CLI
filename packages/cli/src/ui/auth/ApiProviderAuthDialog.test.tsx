/**
 * @license
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { act } from 'react';
import { Text } from 'ink';
import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { AuthType } from '@google/gemini-cli-core';
import { renderWithProviders } from '../../test-utils/render.js';
import { ApiProviderAuthDialog } from './ApiProviderAuthDialog.js';
import { useKeypress } from '../hooks/useKeypress.js';
import { useTextBuffer, type TextBuffer } from '../components/shared/text-buffer.js';

vi.mock('../hooks/useKeypress.js', () => ({
  useKeypress: vi.fn(),
}));

vi.mock('../contexts/UIStateContext.js', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../contexts/UIStateContext.js')>();
  return {
    ...actual,
    useUIState: vi.fn(() => ({
      terminalWidth: 80,
    })),
  };
});

vi.mock('../components/shared/text-buffer.js', () => ({
  useTextBuffer: vi.fn(),
}));

vi.mock('../components/shared/TextInput.js', () => ({
  TextInput: vi.fn(
    ({
      focus,
      placeholder,
    }: {
      focus?: boolean;
      placeholder?: string;
    }) => <Text>{`${focus ? 'focused' : 'blurred'}:${placeholder ?? ''}`}</Text>,
  ),
}));

const mockedUseKeypress = useKeypress as Mock;
const mockedUseTextBuffer = useTextBuffer as Mock;

function createMockBuffer(initialText = ''): TextBuffer {
  return {
    text: initialText,
    lines: [initialText],
    cursor: [0, initialText.length],
    preferredCol: null,
    selectionAnchor: null,
    pastedContent: {},
    allVisualLines: [initialText],
    viewportVisualLines: [initialText],
    visualCursor: [0, initialText.length],
    visualScrollRow: 0,
    visualToLogicalMap: [[0, 0]],
    transformedToLogicalMaps: [[0]],
    visualToTransformedMap: [0],
    transformationsByLine: [[]],
    visualLayout: {
      visualLines: [initialText],
      visualCursor: [0, initialText.length],
      visualScrollRow: 0,
      visualToLogicalMap: [[0, 0]],
      transformedToLogicalMaps: [[0]],
      visualToTransformedMap: [0],
      transformationsByLine: [[]],
    },
    setText: vi.fn(),
    insert: vi.fn(),
    newline: vi.fn(),
    backspace: vi.fn(),
    del: vi.fn(),
    move: vi.fn(),
    undo: vi.fn(),
    redo: vi.fn(),
    replaceRange: vi.fn(),
    deleteWordLeft: vi.fn(),
    deleteWordRight: vi.fn(),
    killLineRight: vi.fn(),
    killLineLeft: vi.fn(),
    handleInput: vi.fn(),
    openInExternalEditor: vi.fn(),
    replaceRangeByOffset: vi.fn(),
    moveToOffset: vi.fn(),
    getOffset: vi.fn(() => 0),
    moveToVisualPosition: vi.fn(),
    getLogicalPositionFromVisual: vi.fn(() => null),
    getExpandedPasteAtLine: vi.fn(() => null),
    togglePasteExpansion: vi.fn(),
    expandedPaste: null,
    vimDeleteWordForward: vi.fn(),
    vimDeleteWordBackward: vi.fn(),
    vimDeleteWordEnd: vi.fn(),
    vimDeleteBigWordForward: vi.fn(),
    vimDeleteBigWordBackward: vi.fn(),
    vimDeleteBigWordEnd: vi.fn(),
    vimChangeWordForward: vi.fn(),
    vimChangeWordBackward: vi.fn(),
    vimChangeWordEnd: vi.fn(),
    vimChangeBigWordForward: vi.fn(),
    vimChangeBigWordBackward: vi.fn(),
    vimChangeBigWordEnd: vi.fn(),
    vimDeleteLine: vi.fn(),
    vimChangeLine: vi.fn(),
    vimDeleteToEndOfLine: vi.fn(),
    vimDeleteToStartOfLine: vi.fn(),
    vimChangeToEndOfLine: vi.fn(),
    vimDeleteToFirstNonWhitespace: vi.fn(),
    vimChangeToStartOfLine: vi.fn(),
    vimChangeToFirstNonWhitespace: vi.fn(),
    vimDeleteToFirstLine: vi.fn(),
    vimDeleteToLastLine: vi.fn(),
    vimChangeMovement: vi.fn(),
    vimMoveLeft: vi.fn(),
    vimMoveRight: vi.fn(),
    vimMoveUp: vi.fn(),
    vimMoveDown: vi.fn(),
    vimMoveWordForward: vi.fn(),
    vimMoveWordBackward: vi.fn(),
    vimMoveWordEnd: vi.fn(),
    vimMoveBigWordForward: vi.fn(),
    vimMoveBigWordBackward: vi.fn(),
    vimMoveBigWordEnd: vi.fn(),
    vimDeleteChar: vi.fn(),
    vimInsertAtCursor: vi.fn(),
    vimAppendAtCursor: vi.fn(),
    vimOpenLineBelow: vi.fn(),
    vimOpenLineAbove: vi.fn(),
    vimAppendAtLineEnd: vi.fn(),
    vimInsertAtLineStart: vi.fn(),
    vimMoveToLineStart: vi.fn(),
    vimMoveToLineEnd: vi.fn(),
    vimMoveToFirstNonWhitespace: vi.fn(),
    vimMoveToFirstLine: vi.fn(),
    vimMoveToLastLine: vi.fn(),
    vimMoveToLine: vi.fn(),
    vimEscapeInsertMode: vi.fn(),
  } as unknown as TextBuffer;
}

describe('ApiProviderAuthDialog', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockedUseTextBuffer
      .mockReturnValueOnce(createMockBuffer())
      .mockReturnValueOnce(createMockBuffer())
      .mockReturnValueOnce(createMockBuffer());
  });

  it('moves focus down and up with arrow keys', async () => {
    const { lastFrame, waitUntilReady, unmount } = renderWithProviders(
      <ApiProviderAuthDialog
        authType={AuthType.USE_OPENAI}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    await waitUntilReady();

    const dialogKeypressHandler = mockedUseKeypress.mock.calls[0][0];

    expect(lastFrame()).toContain('focused:Required');
    expect(lastFrame()).toContain(
      'blurred:Optional, e.g. https://api.openai.com/v1',
    );

    await act(async () => {
      dialogKeypressHandler({ name: 'down', sequence: '', ctrl: false });
    });
    await waitUntilReady();

    expect(lastFrame()).toContain('blurred:Required');
    expect(lastFrame()).toContain(
      'focused:Optional, e.g. https://api.openai.com/v1',
    );

    await act(async () => {
      dialogKeypressHandler({ name: 'up', sequence: '', ctrl: false });
    });
    await waitUntilReady();

    expect(lastFrame()).toContain('focused:Required');
    unmount();
  });

  it('does not move past the first or last field', async () => {
    const { lastFrame, waitUntilReady, unmount } = renderWithProviders(
      <ApiProviderAuthDialog
        authType={AuthType.USE_ANTHROPIC}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    await waitUntilReady();

    const dialogKeypressHandler = mockedUseKeypress.mock.calls[0][0];

    await act(async () => {
      dialogKeypressHandler({ name: 'up', sequence: '', ctrl: false });
    });
    await waitUntilReady();

    expect(lastFrame()).toContain('focused:Required');

    await act(async () => {
      dialogKeypressHandler({ name: 'down', sequence: '', ctrl: false });
      dialogKeypressHandler({ name: 'down', sequence: '', ctrl: false });
      dialogKeypressHandler({ name: 'down', sequence: '', ctrl: false });
    });
    await waitUntilReady();

    expect(lastFrame()).toContain(
      'focused:Optional, e.g. gpt-4.1 / claude-3-7-sonnet',
    );
    unmount();
  });
});
