import assert from 'node:assert/strict';

import type * as caml from '@wikibonsai/caml';

import type { CamlOptions } from '../../src/types';
import * as lib from '../../src/lib/caml';


const OPTS: CamlOptions = {
  attrs: { render: true },
  cssNames: { attr: 'attr', attrbox: 'attrbox', attrItem: 'attr-item', key: 'key__' },
};

/** the hooks caml defines, called directly with no marked instance */
interface CamlHooks {
  preprocess: (markdown: string) => string;
  postprocess: (html: string) => string;
}

interface PreprocessCase {
  mkdn: string;
  expdMkdn: string;
  expdAttrs: Record<string, caml.CamlValData[]>;
}

interface PostprocessCase {
  opts: CamlOptions;
  mkdn: string;
  html: string;
  expdHtml: string;
}

describe('unit: caml hooks', () => {

  describe('preprocess', () => {

    const testPreprocess = (params: PreprocessCase) =>
      (): void => {
        const hooks: CamlHooks = lib.caml(OPTS).hooks as CamlHooks;
        assert.strictEqual(hooks.preprocess(params.mkdn), params.expdMkdn);
        assert.deepStrictEqual(lib.attributeCollection, params.expdAttrs);
      };

    it('strips the attr text, keeps the line break, collects the value', testPreprocess({
      mkdn: ': title :: Hello\n'
          + 'body\n',
      expdMkdn: '\nbody\n',
      expdAttrs: { title: [{ type: 'string', string: 'Hello', value: 'Hello' }] },
    }));

    it('leaves markdown with no attrs unchanged and collects nothing', testPreprocess({
      mkdn: 'body\n',
      expdMkdn: 'body\n',
      expdAttrs: {},
    }));

    it('normalizes crlf line endings to lf', testPreprocess({
      mkdn: ': title :: Hello\r\n'
          + 'body\r\n',
      expdMkdn: '\nbody\n',
      expdAttrs: { title: [{ type: 'string', string: 'Hello', value: 'Hello' }] },
    }));

    it('skips an unprefixed attr behind a numbered list marker', testPreprocess({
      mkdn: '1. key :: value\n',
      expdMkdn: '1. key :: value\n',
      expdAttrs: {},
    }));

    it('skips an attr inside an inline code span that spans lines', testPreprocess({
      mkdn: '`a\n'
          + ': key :: value\n'
          + '`\n',
      expdMkdn: '`a\n'
              + ': key :: value\n'
              + '`\n',
      expdAttrs: {},
    }));

    it('reads a mkdn list to its last item when no line break follows it', testPreprocess({
      mkdn: ': tag ::\n'
          + '- a\n'
          + '- b',
      expdMkdn: '',
      expdAttrs: {
        tag: [
          { type: 'string', string: 'a', value: 'a' },
          { type: 'string', string: 'b', value: 'b' },
        ],
      },
    }));

    it('reads a lone mkdn list item when no line break follows it', testPreprocess({
      mkdn: ': tag ::\n'
          + '- a',
      expdMkdn: '',
      expdAttrs: { tag: [{ type: 'string', string: 'a', value: 'a' }] },
    }));

    it('leaves the prose after a block item and a blank line in the markdown', testPreprocess({
      mkdn: ': tag ::\n'
          + '- |\n'
          + '  a\n'
          + '\n'
          + 'prose\n',
      expdMkdn: 'prose\n',
      expdAttrs: {
        tag: [
          {
            type: 'string',
            string: '|\n'
                  + '  a',
            value: 'a\n',
          },
        ],
      },
    }));

    it('reads the items after a block item and a blank line', testPreprocess({
      mkdn: ': tag ::\n'
          + '- |\n'
          + '  a\n'
          + '\n'
          + '- b\n'
          + '- c\n',
      expdMkdn: '',
      expdAttrs: {
        tag: [
          {
            type: 'string',
            string: '|\n'
                  + '  a',
            value: 'a\n',
          },
          { type: 'string', string: 'b', value: 'b' },
          { type: 'string', string: 'c', value: 'c' },
        ],
      },
    }));

    it('ends a block item at a line less than two spaces past its bullet', testPreprocess({
      mkdn: ': tag ::\n'
          + '- |\n'
          + '  a\n'
          + ' b\n',
      expdMkdn: ' b\n',
      expdAttrs: {
        tag: [
          {
            type: 'string',
            string: '|\n'
                  + '  a',
            value: 'a\n',
          },
        ],
      },
    }));

    it('reads a block item body line shaped like an attr as body text', testPreprocess({
      mkdn: ': tag ::\n'
          + '- |\n'
          + '  key :: v\n'
          + '- last\n',
      expdMkdn: '',
      expdAttrs: {
        tag: [
          {
            type: 'string',
            string: '|\n'
                  + '  key :: v',
            value: 'key :: v\n',
          },
          { type: 'string', string: 'last', value: 'last' },
        ],
      },
    }));

  });

  describe('postprocess', () => {

    const testPostprocess = (params: PostprocessCase) =>
      (): void => {
        const hooks: CamlHooks = lib.caml(params.opts).hooks as CamlHooks;
        hooks.preprocess(params.mkdn);
        assert.strictEqual(hooks.postprocess(params.html), params.expdHtml);
      };

    it('prepends the attrbox to the html', testPostprocess({
      opts: OPTS,
      mkdn: ': title :: Hello\n',
      html: '<p>body</p>\n',
      expdHtml: '<aside class="attrbox">\n'
              +   '<dl>\n'
              +     '<div class="attr-item">\n'
              +       '<dt class="key__title">title</dt>\n'
              +       '<dd><span class="attr string">Hello</span></dd>\n'
              +     '</div>\n'
              +   '</dl>\n'
              + '</aside>\n'
              + '<p>body</p>\n',
    }));

    it('returns the html unchanged when no attrs were collected', testPostprocess({
      opts: OPTS,
      mkdn: 'body\n',
      html: '<p>body</p>\n',
      expdHtml: '<p>body</p>\n',
    }));

    it('returns the html unchanged when attrs.render is false', testPostprocess({
      opts: { ...OPTS, attrs: { render: false } },
      mkdn: ': title :: Hello\n',
      html: '<p>body</p>\n',
      expdHtml: '<p>body</p>\n',
    }));

    it('returns the html unchanged when it already holds an attrbox', testPostprocess({
      opts: OPTS,
      mkdn: ': title :: Hello\n',
      html: '<aside class="attrbox">x</aside>\n',
      expdHtml: '<aside class="attrbox">x</aside>\n',
    }));

    it('falls back to the default css names when cssNames is empty', testPostprocess({
      opts: { attrs: { render: true }, cssNames: {} },
      mkdn: ': title :: Hello\n',
      html: '',
      expdHtml: '<aside class="attrbox">\n'
              +   '<dl>\n'
              +     '<div class="attr-item">\n'
              +       '<dt class="key__title">title</dt>\n'
              +       '<dd><span class="attr string">Hello</span></dd>\n'
              +     '</div>\n'
              +   '</dl>\n'
              + '</aside>\n',
    }));

  });

});
