import { describe, expect, it } from 'vitest';
import { fromMinor, toMinor } from './money';
import { OrgCreateBody } from './orgs';
import { ProjectCreateBody } from './projects';

describe('money strings', () => {
  it('parses and formats by currency exponent', () => {
    expect(toMinor('1,234.5', 'USD')).toBe('123450');
    expect(toMinor('1234.567', 'USD')).toBeNull();
    expect(toMinor('5000', 'JPY')).toBe('5000');
    expect(toMinor('5.1', 'JPY')).toBeNull();
    expect(toMinor('-1', 'USD')).toBeNull();
    expect(fromMinor('123450', 'USD')).toBe('1234.50');
    expect(fromMinor('5', 'USD')).toBe('0.05');
  });
});

describe('URL fields (P4.1)', () => {
  it('refuse javascript: and data: URLs', () => {
    expect(
      OrgCreateBody.safeParse({ name: 'Org', type: 'FUNDER', website: 'javascript:alert(1)' }).success,
    ).toBe(false);
    expect(
      OrgCreateBody.safeParse({ name: 'Org', type: 'FUNDER', website: 'https://org.example' }).success,
    ).toBe(true);
    const p = ProjectCreateBody.safeParse({ name: 'P', links: { website: 'data:text/html,<script>' } });
    expect(p.success).toBe(false);
  });
});
