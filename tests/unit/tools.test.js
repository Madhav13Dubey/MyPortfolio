import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { layoutKeys } from '../../src/scripts/keyboard.js';
import { GROUPS, PROJECTS, TOOLS, projectsWith, toolTyped } from '../../src/scripts/tools-data.js';

const html = readFileSync('index.html', 'utf8');

describe('tools', () => {
  it('has a group, a logo and a place in the page for every tool', () => {
    expect(TOOLS).toHaveLength(20);
    for (const { id, group } of TOOLS) {
      expect(GROUPS[group], id).toBeDefined();
      expect(existsSync(`src/assets/images/tech/${id}.svg`), id).toBe(true);
      expect(html, id).toContain(`data-id="${id}"`);
    }
  });

  it('only plays tools that exist, and books that are on the shelf', () => {
    const ids = TOOLS.map((t) => t.id);
    for (const { name, tools, book } of PROJECTS) {
      expect(ids, name).toEqual(expect.arrayContaining(tools));
      if (book) expect(html, name).toContain(`data-demo="${book}"`);
    }
    expect(projectsWith('react').map((p) => p.name)).toEqual(['ChatXplore', 'Gemini Clone']);
  });

  it('recognises a tool from the letters being typed', () => {
    expect(toolTyped('xxreact')?.name).toBe('React');
    expect(toolTyped('JavaS')?.name).toBe('JavaScript');
    expect(toolTyped('c+')?.name).toBe('C++');
    expect(toolTyped('r')).toBeNull();
    expect(toolTyped('hello')).toBeNull();
  });

  it.each([
    ['wide', false, 25],
    ['phone', true, 23],
  ])('gives every key its own place on a %s board', (_, phone, count) => {
    const { keys, cols, rows } = layoutKeys(phone);
    expect(keys).toHaveLength(count);
    expect(new Set(keys.map((k) => k.tool).filter(Boolean)).size).toBe(20);
    // each unit of the board is covered exactly once
    const covered = keys.flatMap((k) =>
      Array.from({ length: k.width }, (_u, i) => `${k.x - (k.width - 1) / 2 + i},${k.z}`),
    );
    expect(new Set(covered).size).toBe(covered.length);
    expect(covered).toHaveLength(cols * rows);
  });
});
