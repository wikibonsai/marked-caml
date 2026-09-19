import assert from 'node:assert/strict';

import { Marked } from 'marked';
import camlExtension from '../src';


// malformed-input (failure-tier) suite. proves the caml render path DEGRADES GRACEFULLY on
// malformed attr syntax: it never throws, never hangs, and always returns a string. where an
// established no-match / passthrough behavior exists, the raw source text (or its
// recognizable core) is additionally asserted to survive into the output.
//
// NOTE: html-escaping of dangerous characters is intentionally NOT asserted here (that fix
// is pending) — these cases only assert the render path does not crash. mocha's default
// timeout is the hang guard for the absurdly-long-input case (no timeout is raised). a fresh
// marked instance is built per case, mirroring the sibling render specs.

describe('marked-caml: malformed', () => {

  // a key with no value never matches the caml attr grammar — the raw text passes through.
  it('attr; key no value; no crash', () => {
    const mkdn: string = ': key ::\n';
    const md: Marked = new Marked(camlExtension());
    let actl: string = '';
    assert.doesNotThrow(() => { actl = md.parse(mkdn) as string; });
    assert.strictEqual(typeof actl, 'string');
    assert.ok(actl.includes(': key ::'), 'unmatched key-only attr text should pass through');
  });

  // a value with no key never matches — the raw text passes through.
  it('attr; value no key; no crash', () => {
    const mkdn: string = ':: value\n';
    const md: Marked = new Marked(camlExtension());
    let actl: string = '';
    assert.doesNotThrow(() => { actl = md.parse(mkdn) as string; });
    assert.strictEqual(typeof actl, 'string');
    assert.ok(actl.includes(':: value'), 'unmatched value-only attr text should pass through');
  });

  it('attr; unclosed wiki list; no crash', () => {
    const mkdn: string = ': key :: [[\n';
    const md: Marked = new Marked(camlExtension());
    let actl: string = '';
    assert.doesNotThrow(() => { actl = md.parse(mkdn) as string; });
    assert.strictEqual(typeof actl, 'string');
    assert.ok(actl.includes('[['), 'unclosed wiki-list marker should survive into output');
  });

  // mild ReDoS smoke test: mocha's default timeout guards against a hang on the long value.
  it('attr; absurdly long value; no crash; completes', () => {
    const mkdn: string = ': key :: ' + 'a'.repeat(10000) + '\n';
    const md: Marked = new Marked(camlExtension());
    let actl: string = '';
    assert.doesNotThrow(() => { actl = md.parse(mkdn) as string; });
    assert.strictEqual(typeof actl, 'string');
    assert.ok(actl.includes('a'.repeat(10000)), 'long value should survive into output');
  });

  // html-significant chars in the value: escaping is NOT asserted (pending fix) — only that
  // the render path does not crash and the core text survives.
  it('attr; html-significant chars; no crash; escaping not asserted', () => {
    const mkdn: string = ': key :: <script>alert(1)</script>\n';
    const md: Marked = new Marked(camlExtension());
    let actl: string = '';
    assert.doesNotThrow(() => { actl = md.parse(mkdn) as string; });
    assert.strictEqual(typeof actl, 'string');
    assert.ok(actl.includes('alert(1)'), 'value core text should survive into output');
  });

  it('attr; quoted key and value; no crash', () => {
    const mkdn: string = ': "key" :: \'value\'\n';
    const md: Marked = new Marked(camlExtension());
    let actl: string = '';
    assert.doesNotThrow(() => { actl = md.parse(mkdn) as string; });
    assert.strictEqual(typeof actl, 'string');
    assert.ok(actl.includes('value'), 'quoted value core text should survive into output');
  });

  it('attr; bare markers; no crash', () => {
    const mkdn: string = ':\n::\n: :: :\n';
    const md: Marked = new Marked(camlExtension());
    let actl: string = '';
    assert.doesNotThrow(() => { actl = md.parse(mkdn) as string; });
    assert.strictEqual(typeof actl, 'string');
  });

  // a document mixing prose, a valid caml line, a malformed attr line, and more prose:
  // the valid attr renders, the malformed fragments pass through, nothing crashes.
  it('mixed; interrupted syntax mid-document; no crash', () => {
    const mkdn: string =
      'some prose\n' +
      ': valid :: value\n' +
      ': broken ::\n' +
      'more prose\n';
    const md: Marked = new Marked(camlExtension());
    let actl: string = '';
    assert.doesNotThrow(() => { actl = md.parse(mkdn) as string; });
    assert.strictEqual(typeof actl, 'string');
    assert.ok(actl.includes('some prose'), 'leading prose should survive into output');
    assert.ok(actl.includes('more prose'), 'trailing prose should survive into output');
    assert.ok(actl.includes(': broken ::'), 'malformed attr line should pass through');
  });

});
