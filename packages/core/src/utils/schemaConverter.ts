/**
 * @license
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

export type SchemaComplianceMode = 'auto' | 'strict' | 'none';

// TODO(koblod): Replace this passthrough shim with the full schema normalization logic.
export function convertSchema<T>(
  schema: T,
  _mode: SchemaComplianceMode = 'auto',
): T {
  return schema;
}
