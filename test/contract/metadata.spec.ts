import assert from 'node:assert/strict';

import { Marked } from 'marked';

import camlExtension from '../../src';

/** the index exports no option type, so take it from the extension's signature */
type CamlExtensionOpts = Parameters<typeof camlExtension>[0];


interface MetadataCase {
  render?: boolean;
  mkdn: string;
  calls: [string, string][];
}

describe('contract: addAttr reports every attr value in source order', () => {

  const testMetadata = (params: MetadataCase) =>
    (): void => {
      const calls: [string, string][] = [];
      const addAttr: (key: string, value: string) => void = (key: string, value: string): void => {
        calls.push([key, value]);
      };
      const opts: CamlExtensionOpts = { addAttr, attrs: { render: params.render ?? true } };
      const md: Marked = new Marked(camlExtension(opts));
      md.parse(params.mkdn);
      assert.deepStrictEqual(calls, params.calls);
    };

  describe('success', () => {

    it('a single value reports once', testMetadata({
      mkdn: ': title :: Hello\n',
      calls: [['title', 'Hello']],
    }));

    it('a comma list reports each value', testMetadata({
      mkdn: ': tags :: a, b, "c, d"\n',
      calls: [['tags', 'a'], ['tags', 'b'], ['tags', '"c, d"']],
    }));

    it('a markdown list reports each item', testMetadata({
      mkdn: ': tags ::\n'
          + '- a\n'
          + '- b\n',
      calls: [['tags', 'a'], ['tags', 'b']],
    }));

    it('a repeated key reports in source order', testMetadata({
      mkdn: ': a :: one\n'
          + ': b :: two\n'
          + ': a :: three\n',
      calls: [['a', 'one'], ['b', 'two'], ['a', 'three']],
    }));

    it('a block reports its source text, marker included', testMetadata({
      mkdn: ': note :: >\n'
          + '  folded line one\n'
          + '  line two\n',
      calls: [['note', ' >\n'
                     + '  folded line one\n'
                     + '  line two']],
    }));

    it('a block as a markdown list item reports its source text, marker included', testMetadata({
      mkdn: ': list ::\n'
          + '- a\n'
          + '- |\n'
          + '  lit one\n'
          + '  lit two\n',
      calls: [['list', 'a'], ['list', '|\n'
                                    + '  lit one\n'
                                    + '  lit two']],
    }));

    it('attrs.render false still reports the attrs', testMetadata({
      render: false,
      mkdn: ': title :: Hello\n'
          + 'body\n',
      calls: [['title', 'Hello']],
    }));

  });

  describe('edge', () => {

    it('an attr with no value reports an empty string', testMetadata({
      mkdn: ': key ::\n',
      calls: [['key', '']],
    }));

    it('a document with no attrs reports nothing', testMetadata({
      mkdn: 'body\n',
      calls: [],
    }));

    it('an attr inside a code block reports nothing', testMetadata({
      mkdn: '```\n'
          + ': key :: value\n'
          + '```\n',
      calls: [],
    }));

  });

});
