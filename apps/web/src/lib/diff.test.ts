import { describe, expect, it } from 'vitest';
import { lineDiff } from './diff';

describe('lineDiff', () => {
  it('marks added and removed lines and keeps common ones', () => {
    expect(lineDiff('a\nb\nc', 'a\nx\nc')).toEqual([
      { kind: 'same', text: 'a' },
      { kind: 'del', text: 'b' },
      { kind: 'add', text: 'x' },
      { kind: 'same', text: 'c' },
    ]);
    expect(lineDiff('', 'new').filter((l) => l.kind !== 'same')).toEqual([
      { kind: 'del', text: '' },
      { kind: 'add', text: 'new' },
    ]);
  });
});
