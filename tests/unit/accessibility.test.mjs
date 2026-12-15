import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAccessibility,
  getAccessibility,
  setAccessibility,
} from '../../dist/storage.js';

test('настройки доступности проверяют значения и восстанавливаются из хранилища', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const memory = new Map();
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k) => memory.get(k),
        setItem: (k, v) => memory.set(k, v),
      },
    });
    assert.deepEqual(
      normalizeAccessibility({ size: 'unexpected', contrast: 'unknown' }),
      { size: 'normal', contrast: 'standard' },
    );
    assert.deepEqual(getAccessibility(), {
      size: 'normal',
      contrast: 'standard',
    });
    setAccessibility({ size: 'large', contrast: 'dark' });
    assert.deepEqual(getAccessibility(), { size: 'large', contrast: 'dark' });
    memory.set('finstate-accessibility', 'broken JSON');
    assert.deepEqual(getAccessibility(), {
      size: 'normal',
      contrast: 'standard',
    });
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw Error('Storage disabled');
      },
    });
    assert.doesNotThrow(() =>
      setAccessibility({ size: 'medium', contrast: 'light' }),
    );
    assert.deepEqual(getAccessibility(), {
      size: 'normal',
      contrast: 'standard',
    });
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});
