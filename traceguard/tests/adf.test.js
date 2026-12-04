import { test } from 'node:test';
import assert from 'node:assert/strict';

import { markdownToAdf, inline } from '../src/backend/adf.js';

test('inline: bold, italic and plain text', () => {
  assert.deepEqual(inline('Work item **BOLUS-42** rounds *down* now'), [
    { type: 'text', text: 'Work item ' },
    { type: 'text', text: 'BOLUS-42', marks: [{ type: 'strong' }] },
    { type: 'text', text: ' rounds ' },
    { type: 'text', text: 'down', marks: [{ type: 'em' }] },
    { type: 'text', text: ' now' },
  ]);
});

test('inline: underscores inside words are not italics', () => {
  assert.deepEqual(inline('field safety_class stays'), [{ type: 'text', text: 'field safety_class stays' }]);
});

test('the agent assessment format becomes heading, paragraphs and one bullet list', () => {
  const md = [
    '### Change-Impact Assessment: BOLUS-42',
    '',
    '**Change**',
    '',
    'Work item **BOLUS-42** changes rounding.',
    '',
    '*   **Requirement**: SRS-031 (BOLUS-21)',
    '',
    '*   **Risk Control**: RC-12 (BOLUS-14)',
    '',
    'Last line',
  ].join('\n');
  const blocks = markdownToAdf(md);
  assert.deepEqual(blocks.map((b) => b.type), ['heading', 'paragraph', 'paragraph', 'bulletList', 'paragraph']);
  assert.equal(blocks[0].attrs.level, 5);
  assert.equal(blocks[3].content.length, 2); // bullets separated by blank lines stay in one list
  assert.equal(blocks[3].content[0].content[0].content[0].marks[0].type, 'strong');
});

test('single newlines become hard breaks; no empty nodes are produced', () => {
  const [p] = markdownToAdf('line one\nline two');
  assert.deepEqual(p.content.map((n) => n.type), ['text', 'hardBreak', 'text']);
  assert.deepEqual(markdownToAdf('\n\n  \n'), []);
});
