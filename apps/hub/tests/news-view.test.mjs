import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activitySeries, filterNewsItems } from '../src/modules/news/view.ts';

test('activity uses calendar days and distinguishes missing digest from empty digest', () => {
  const series = activitySeries([{ day: '2026-11-10', item_count: 4 }, { day: '2026-11-08', item_count: 0 }], '2026-11-10', 3);
  assert.deepEqual(series, [
    { day: '2026-11-08', count: 0, available: true },
    { day: '2026-11-09', count: 0, available: false },
    { day: '2026-11-10', count: 4, available: true },
  ]);
});

test('search handles accents and combines unread, source and topic filters', () => {
  const items = [
    { title: 'Sécurité des agents', summary: 'Azure', why: '', source: 'Microsoft', tags: ['MCP'], read_at: null },
    { title: 'Sécurité des agents', summary: 'Azure', why: '', source: 'Microsoft', tags: ['MCP'], read_at: '2026-11-10' },
    { title: 'Agents', summary: '', why: '', source: 'OpenAI', tags: ['MCP'], read_at: null },
  ];
  assert.equal(filterNewsItems(items, { search: 'securite', unread: true, source: 'Microsoft', tag: 'MCP' }).length, 1);
  assert.equal(filterNewsItems(items, { search: '', unread: false, source: '', tag: 'RAG' }).length, 0);
});
