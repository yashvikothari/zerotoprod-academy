import { describe, expect, it } from 'vitest';
import {
  analyzeDockerfile,
  NAIVE_DOCKERFILE,
  OPTIMIZED_DOCKERFILE,
  parseDockerfile,
} from '../../src/sim/devops/dockerfile';

const ids = (text: string, ignore = false) =>
  analyzeDockerfile(text, 'source', ignore).findings.map((f) => f.id);

describe('Dockerfile optimizer', () => {
  it('parses stages, continuations and unsupported instructions', () => {
    const p = parseDockerfile(
      'FROM node:20-alpine AS build\nRUN apk add --no-cache \\\n  git\nONBUILD RUN x\nFROM scratch\nCOPY --from=build /a /a\n',
    );
    expect(p.stages.map((s) => [s.name, s.image])).toEqual([
      ['build', 'node:20-alpine'],
      [null, 'scratch'],
    ]);
    expect(p.stages[0]?.lines[1]?.args).toBe('apk add --no-cache git');
    expect(p.warnings[0]).toMatch(/ONBUILD/);
  });

  it('flags the first draft with every relevant rule', () => {
    expect(ids(NAIVE_DOCKERFILE)).toEqual(['DF001', 'DF002', 'DF003', 'DF004', 'DF005', 'DF008']);
  });

  it('finds nothing in the optimized version', () => {
    expect(ids(OPTIMIZED_DOCKERFILE, true)).toEqual([]);
  });

  it('flags apt caches, ADD for local files and root users', () => {
    const f =
      'FROM node:20-slim\nRUN apt-get update && apt-get install -y curl\nADD src /app/src\nUSER root\nCMD ["node"]';
    expect(ids(f, true)).toEqual(expect.arrayContaining(['DF003', 'DF006', 'DF007']));
  });

  it('reuses the dependency layer after a source change only when manifests are copied first', () => {
    const naive = analyzeDockerfile(NAIVE_DOCKERFILE, 'source', false);
    const opt = analyzeDockerfile(OPTIMIZED_DOCKERFILE, 'source', true);
    expect(naive.layers.find((l) => l.text.startsWith('RUN npm install'))?.cache).toBe('MISS');
    expect(
      opt.layers.find((l) => l.text.includes('npm ci') && !l.text.includes('omit'))?.cache,
    ).toBe('HIT');
    expect(opt.rebuildSeconds).toBeLessThan(naive.rebuildSeconds);
  });

  it('rebuilds dependencies when package.json changes, and nothing when nothing changed', () => {
    const deps = analyzeDockerfile(OPTIMIZED_DOCKERFILE, 'deps', true);
    expect(
      deps.layers.filter((l) => l.text.includes('npm ci')).every((l) => l.cache === 'MISS'),
    ).toBe(true);
    expect(analyzeDockerfile(OPTIMIZED_DOCKERFILE, 'none', true).rebuildSeconds).toBe(0);
  });

  it('counts only the final stage toward image size', () => {
    const naive = analyzeDockerfile(NAIVE_DOCKERFILE, 'source', false).imageSizeMb;
    const opt = analyzeDockerfile(OPTIMIZED_DOCKERFILE, 'source', true).imageSizeMb;
    expect(naive).toBeGreaterThan(1000);
    expect(opt).toBeLessThan(300);
  });
});
