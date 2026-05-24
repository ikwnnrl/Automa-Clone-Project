import { describe, it, expect } from 'vitest';
import { SCHEMAS_VERSION } from './index.js';

describe('block-schemas', () => {
  it('exports SCHEMAS_VERSION', () => {
    expect(SCHEMAS_VERSION).toBe(1);
  });
});
