import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BACKGROUND_TOKENS,
  TEXT_TOKENS,
  UI_BOUNDARY_TOKENS,
  contrastRatio,
  darkTokens,
  lightTokens,
  type ThemeTokens,
} from '../../src/styles/tokens';

const css = readFileSync('src/styles/index.css', 'utf8');

function cssBlock(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`Missing ${selector} block`);
  return css.slice(start, css.indexOf('}', start));
}

describe.each([
  ['dark', darkTokens, '.dark'],
  ['light', lightTokens, ':root'],
] as [string, ThemeTokens, string][])('%s theme tokens', (_name, tokens, selector) => {
  it('match index.css exactly', () => {
    const block = cssBlock(selector);
    for (const [k, v] of Object.entries(tokens)) {
      expect(block, `--${k}`).toMatch(new RegExp(`--${k}:\\s*${v};`, 'i'));
    }
  });

  it.each(TEXT_TOKENS)('%s text reaches 4.5:1 on every background', (fg) => {
    for (const bg of BACKGROUND_TOKENS) {
      expect(contrastRatio(tokens[fg], tokens[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(UI_BOUNDARY_TOKENS)('%s boundary reaches 3:1 on every background', (fg) => {
    for (const bg of BACKGROUND_TOKENS) {
      expect(contrastRatio(tokens[fg], tokens[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('text on the accent button reaches 4.5:1', () => {
    expect(contrastRatio(tokens['on-accent'], tokens.accent)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('contrastRatio', () => {
  it('matches known values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
  });
});
