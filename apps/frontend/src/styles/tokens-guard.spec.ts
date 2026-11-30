import { describe, expect, it } from 'vitest';

const scssModules = (
  import.meta as unknown as {
    glob: (
      pattern: string,
      opts: { query: string; import: string; eager: boolean },
    ) => Record<string, string>;
  }
).glob('../app/**/*.scss', {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('CSS Design Tokens Guard (M11)', () => {
  it('impide colores hexadecimales literales fuera de _tokens.scss', () => {
    const entries = Object.entries(scssModules);
    expect(entries.length).toBeGreaterThan(0);

    const violations: string[] = [];
    const hexRegex = /#[0-9a-fA-F]{3,8}\b/;

    for (const [file, content] of entries) {
      const lines = content.split('\n');
      lines.forEach((line: string, index: number) => {
        if (hexRegex.test(line)) {
          violations.push(`${file}:${index + 1}: ${line.trim()}`);
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
