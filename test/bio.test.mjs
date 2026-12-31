import test from 'node:test';
import assert from 'node:assert/strict';
import { BIO_MAX_LENGTH, sanitiseBio, sanitiseCreated } from '../api/_lib/bio.mjs';

test('sanitiseBio turns anything that is not a string into an empty bio', () => {
  assert.equal(sanitiseBio(undefined), '');
  assert.equal(sanitiseBio(null), '');
  assert.equal(sanitiseBio(42), '');
  assert.equal(sanitiseBio({ description: 'hi' }), '');
  assert.equal(sanitiseBio(['hi']), '');
});

test('sanitiseBio keeps plain text and the author line breaks', () => {
  assert.equal(sanitiseBio('hello world'), 'hello world');
  assert.equal(sanitiseBio('line one\nline two'), 'line one\nline two');
  assert.equal(sanitiseBio('  padded  '), 'padded');
});

test('sanitiseBio drops control characters and invisible filler', () => {
  assert.equal(sanitiseBio('a\u0000b\u0007c'), 'abc');
  assert.equal(sanitiseBio('zero\u200Bwidth\uFEFF'), 'zerowidth');
  assert.equal(sanitiseBio('bidi\u202Etext'), 'biditext');
  /* A tab is whitespace, so it collapses to a single space instead of vanishing. */
  assert.equal(sanitiseBio('a\tb'), 'a b');
});

test('sanitiseBio normalises newlines and collapses blank runs', () => {
  assert.equal(sanitiseBio('a\r\nb\rc'), 'a\nb\nc');
  assert.equal(sanitiseBio('a\n\n\n\nb'), 'a\n\nb');
  assert.equal(sanitiseBio('a\n   \nb'), 'a\n\nb');
  assert.equal(sanitiseBio('too    many     spaces'), 'too many spaces');
});

test('sanitiseBio caps the length and never ends on a broken emoji', () => {
  const long = 'x'.repeat(400);
  const capped = sanitiseBio(long);
  assert.equal(capped.length, BIO_MAX_LENGTH + 1);
  assert.ok(capped.endsWith('…'));

  const words = sanitiseBio('word '.repeat(80));
  assert.ok(words.length <= BIO_MAX_LENGTH + 1);
  assert.ok(words.endsWith('…'));

  /* Slicing right inside a surrogate pair must not emit a dangling half. */
  const emoji = sanitiseBio('😀'.repeat(BIO_MAX_LENGTH));
  const lastCode = emoji.charCodeAt(emoji.length - 2);
  assert.ok(lastCode < 0xd800 || lastCode > 0xdbff || emoji.endsWith('…'));
  assert.equal([...emoji].every((part) => part === '…' || part === '😀'), true);
});

test('sanitiseCreated accepts a real Roblox date and normalises it to ISO UTC', () => {
  assert.equal(sanitiseCreated('2006-03-08T17:17:52.9Z'), '2006-03-08T17:17:52.900Z');
  assert.equal(sanitiseCreated('2006-02-27T14:57:00Z'), '2006-02-27T14:57:00.000Z');
  assert.equal(sanitiseCreated('  2006-03-08T17:17:52Z  '), '2006-03-08T17:17:52.000Z');
});

test('sanitiseCreated refuses junk, out of range dates and non strings', () => {
  assert.equal(sanitiseCreated(undefined), '');
  assert.equal(sanitiseCreated(null), '');
  assert.equal(sanitiseCreated(12345), '');
  assert.equal(sanitiseCreated(''), '');
  assert.equal(sanitiseCreated('not-a-date'), '');
  assert.equal(sanitiseCreated('1970-01-01T00:00:00Z'), '');
  assert.equal(sanitiseCreated('2999-01-01T00:00:00Z'), '');
  assert.equal(sanitiseCreated('x'.repeat(200)), '');
});

test('sanitiseBio is idempotent', () => {
  const once = sanitiseBio('  ~hmphh  \n\n\n\n not like I care~  ');
  assert.equal(sanitiseBio(once), once);
});
