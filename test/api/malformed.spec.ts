import assert from 'node:assert/strict';

import { Marked } from 'marked';

import camlExtension from '../../src';


// malformed input (failure tier): the render path never throws and always returns a string;
// where the parser has a no-match or recovery path, the raw text passes through into the output.
// mocha's default timeout is the hang guard for the long-value case.
// html escaping is not asserted here; the html-significant case checks that the core text survives.

interface MalformedCase {
  mkdn: string;
  /** includes-style fragments the output must contain; empty when only no-crash is asserted */
  passthrough: string[];
}

/** a fresh marked instance per case, caml alone (as in render-wo-wiki.spec) */
const testMalformed = (params: MalformedCase) =>
  (): void => {
    const md: Marked = new Marked(camlExtension());
    let actl: string = '';
    assert.doesNotThrow(() => { actl = md.parse(params.mkdn) as string; });
    assert.strictEqual(typeof actl, 'string');
    for (const fragment of params.passthrough) {
      assert.ok(
        actl.includes(fragment),
        `raw text should pass through: ${JSON.stringify(fragment).slice(0, 60)}`,
      );
    }
  };

describe('marked-caml: malformed', () => {

  // a value with no key never matches; the raw text passes through.
  it('attr; value no key; no crash', testMalformed({
    mkdn: ':: value\n',
    passthrough: [':: value'],
  }));

  it('attr; unclosed wiki list; no crash', testMalformed({
    mkdn: ': key :: [[\n',
    passthrough: ['[['],
  }));

  // mild ReDoS smoke test: mocha's default timeout guards against a hang on the long value.
  it('attr; absurdly long value; no crash; completes', testMalformed({
    mkdn: ': key :: ' + 'a'.repeat(10000) + '\n',
    passthrough: ['a'.repeat(10000)],
  }));

  // escaping is not asserted; only that the core text survives.
  it('attr; html-significant chars; no crash; the text inside survives', testMalformed({
    mkdn: ': key :: <script>alert(1)</script>\n',
    passthrough: ['alert(1)'],
  }));

  it('attr; quoted key and value; no crash', testMalformed({
    mkdn: ': "key" :: \'value\'\n',
    passthrough: ['value'],
  }));

  it('attr; bare markers; no crash', testMalformed({
    mkdn: ':\n'
        + '::\n'
        + ': :: :\n',
    passthrough: [],
  }));

  // prose, a valid caml line, a malformed attr line, more prose:
  // the valid attr renders, the malformed fragments pass through, nothing crashes.
  it('mixed; interrupted syntax mid-document; no crash', testMalformed({
    mkdn: 'some prose\n'
        + ': valid :: value\n'
        + ': broken ::\n'
        + 'more prose\n',
    passthrough: ['some prose', 'more prose'],
  }));

});
