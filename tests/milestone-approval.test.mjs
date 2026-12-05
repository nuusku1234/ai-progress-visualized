// C4: milestone approval by ticking candidates in the pull-request description.
// Samples in tests/fixtures/milestone-approval/ (the bot's real output on the fixture data).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import YAML from 'yaml';
import { parseApproval, cleanTitle, titleAsSentence, lineTitle, fallbackSentence, labShort } from '../scripts/lib/milestone-approval.mjs';
import { plan } from '../scripts/milestone-merge.mjs';

const F = 'tests/fixtures/milestone-approval/';
const read = (f) => fs.readFileSync(F + f, 'utf8');
const milestonesText = fs.readFileSync('content/milestones.yaml', 'utf8');
const run = (bodyFile, prNumber = 12) => plan({ body: read(bodyFile), candidatesYaml: read('candidates.yaml'), milestonesText, prNumber, today: '2026-12-07' });
const count = (text) => YAML.parse(text).milestones.length;

test('none ticked: nothing is added', () => {
  const p = run('body-none-ticked.md');
  assert.equal(p.addition, '');
  assert.equal(p.newText, milestonesText);
  assert.equal(p.result.unticked, 5);
  assert.match(p.comment, /^Nothing was added: no candidate was ticked\./);
});

test('two ticked: one with the owner\'s sentence, one using its cleaned-up title', () => {
  const p = run('body-two-ticked.md');
  assert.equal(count(p.newText), count(milestonesText) + 2);
  const added = YAML.parse(p.newText).milestones.slice(-2);
  assert.deepEqual(added[0], {
    date: '2026-12-03',
    title: 'Introducing MedGemma 2: Our most capable open model for health AI developers',
    text: 'Google releases MedGemma 2, an open model for building health AI tools.',
    url: 'https://research.google/blog/introducing-medgemma-2-our-most-capable-open-model-for-health-ai-developers/',
    checked: '2026-12-07',
    addedBy: 'owner, approved in pull request #12',
  });
  assert.equal(added[1].title, 'Introducing Mistral Crash Dynamics');
  assert.equal(added[1].text, 'Mistral releases Crash Dynamics.', 'opener dropped, lab named');
  assert.equal(added[1].date, '2026-12-03', 'date comes from the candidates file');
  assert.match(added[1].addedBy, /sentence made from the title/);
  assert.equal(p.result.skipped.length, 0);
  // The rest of the file is untouched: the new text starts with the old text.
  assert.ok(p.newText.startsWith(milestonesText));
});

test('malformed: skipped, reported in the comment, never published', () => {
  const p = run('body-malformed.md');
  assert.equal(p.addition, '');
  assert.equal(p.newText, milestonesText);
  assert.equal(p.result.skipped.length, 2);
  assert.match(p.comment, /^Nothing was added\.\n/);
  assert.match(p.comment, /Skipped, not published \(2\)/);
  assert.match(p.comment, /not in the form "- \[x\] title — https:\/\/link"/);
  assert.match(p.comment, /the link is not one of this week's candidates/);
});

test('approval edge cases: bad sentences, extra text, duplicates, unticked sentence', () => {
  const cands = [
    { n: 1, title: 'Lab A releases Model One', url: 'https://epoch.ai/benchmarks/eci', date: '2026-12-01' },
    { n: 2, title: 'Lab B releases Model Two', url: 'https://epoch.ai/benchmarks/eci', date: '2026-12-02' },
    { n: 3, title: 'Show HN: A thing | Example', url: 'https://example.com/a', date: '2026-12-03' },
    { n: 4, title: 'Fourth', url: 'https://example.com/d', date: '2026-12-03' },
  ];
  const body = [
    '- [x] Lab B releases Model Two — https://epoch.ai/benchmarks/eci', // shared link: matched by title
    '  Sentence: Lab B releases Model Two',
    '- [X] Show HN: A thing | Example — https://example.com/a',
    '  Sentence: <script>alert(1)</script>',
    '- [x] Lab B releases Model Two — https://epoch.ai/benchmarks/eci',
    '  Sentence:',
    '- [ ] Fourth — https://example.com/d',
    '  Sentence: I wrote this but forgot the tick.',
    '- [x] Lab A releases Model One — https://epoch.ai/benchmarks/eci',
    '  Sentence: First sentence.',
    '  A second line nobody asked for.',
  ].join('\r\n'); // GitHub sends Windows line endings from some editors
  const r = parseApproval(body, cands, []);
  assert.deepEqual(r.approved.map((a) => [a.candidate.n, a.sentence]), [[2, 'Lab B releases Model Two.']]);
  const reasons = r.skipped.map((s) => s.reason).join(' | ');
  assert.match(reasons, /plain words only/);
  assert.match(reasons, /ticked twice/);
  assert.match(reasons, /box was not ticked/);
  assert.match(reasons, /extra text under this candidate/);
  // Already on the timeline (same link and title) is skipped.
  const again = parseApproval('- [x] Lab A releases Model One — https://epoch.ai/benchmarks/eci', cands, [{ url: 'https://epoch.ai/benchmarks/eci', title: 'Lab A releases Model One' }]);
  assert.equal(again.approved.length, 0);
  assert.match(again.skipped[0].reason, /already on the timeline/);
  // Two sentences, or a very long one, are refused.
  assert.equal(parseApproval('- [x] Fourth — https://example.com/d\n  Sentence: One. Two. Three.', cands).approved.length, 0);
  assert.equal(parseApproval(`- [x] Fourth — https://example.com/d\n  Sentence: ${'word '.repeat(80)}`, cands).approved.length, 0);
});

test('title clean-up', () => {
  assert.equal(cleanTitle('Show HN: A thing | Example'), 'A thing');
  assert.equal(cleanTitle('  "quoted title."  '), 'Quoted title');
  assert.equal(titleAsSentence('Did AI rediscover an attack?'), 'Did AI rediscover an attack?');
  assert.equal(lineTitle('A — B'), 'A - B', 'the separator never appears inside a title');
});

test('v1.1 fallback sentence: openers dropped, lab named, model items, plain titles kept', () => {
  assert.equal(labShort('Mistral AI'), 'Mistral');
  assert.equal(labShort('Google AI blog (official blog)'), 'Google');
  assert.equal(labShort('OpenAI'), 'OpenAI');
  assert.equal(fallbackSentence({ title: 'Introducing Mistral Crash Dynamics.', source: 'Mistral AI (official blog)' }), 'Mistral releases Crash Dynamics.');
  assert.equal(fallbackSentence({ title: 'Announcing MedGemma 2: Our most capable open model', source: 'Google Research (official blog)' }), 'Google Research releases MedGemma 2.');
  assert.equal(fallbackSentence({ title: 'GPT-6 Astra (OpenAI)', lab: 'OpenAI', model: 'GPT-6 Astra' }), 'OpenAI releases GPT-6 Astra.');
  assert.equal(fallbackSentence({ title: 'Meet Gemini 4 Argon', lab: 'Google DeepMind', model: 'Gemini 4 Argon' }), 'Google DeepMind releases Gemini 4 Argon.');
  assert.equal(fallbackSentence({ title: 'A model disproved a conjecture in geometry', source: 'Hacker News (900 points)' }), 'A model disproved a conjecture in geometry.');
  assert.equal(fallbackSentence({ title: 'Introducing something', source: 'Hacker News (900 points)' }), 'Introducing something.', 'no lab known: title kept');
});
