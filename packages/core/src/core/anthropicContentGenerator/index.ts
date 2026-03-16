/**
 * @license
 * Copyright 2025 Qwen
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  ContentGenerator,
  ContentGeneratorConfig,
} from '../contentGenerator.js';
import type { Config } from '../../config/config.js';
import { AnthropicContentGenerator } from './anthropicContentGenerator.js';

export { AnthropicContentGenerator } from './anthropicContentGenerator.js';

function normalizeConfig(
  config: ContentGeneratorConfig,
  cliConfig: Config,
): ContentGeneratorConfig {
  return {
    ...config,
    // Model selection must come from user settings / explicit provider config.
    model: config.model ?? cliConfig.getModel(),
  };
}

export function createAnthropicContentGenerator(
  contentGeneratorConfig: ContentGeneratorConfig,
  cliConfig: Config,
): ContentGenerator {
  return new AnthropicContentGenerator(
    normalizeConfig(contentGeneratorConfig, cliConfig),
    cliConfig,
  );
}
