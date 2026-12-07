import assert from 'node:assert/strict';

import type { MarkedExtension } from 'marked';
import { Marked } from 'marked';

import camlExtension from '../../src';

/** the index exports no option type, so take it from the extension's signature */
type CamlExtensionOpts = Parameters<typeof camlExtension>[0];


interface OptionCase {
  opts: CamlExtensionOpts;
  mkdn: string;
  html: string;
}

describe('api: camlExtension options', () => {

  it('returns a marked extension with preprocess and postprocess hooks and no tokenizers', () => {
    const ext: MarkedExtension = camlExtension();
    assert.deepStrictEqual(ext.extensions, []);
    assert.deepStrictEqual(Object.keys(ext.hooks ?? {}).sort(), ['postprocess', 'preprocess']);
  });

  describe('a partial option merges with the defaults', () => {

    const testOption = (params: OptionCase) =>
      (): void => {
        const md: Marked = new Marked(camlExtension(params.opts));
        assert.strictEqual(md.parse(params.mkdn), params.html);
      };

    it('no options renders with the default css names', testOption({
      opts: {},
      mkdn: ': title :: Hello\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__title">title</dt>\n'
          +       '<dd><span class="attr string">Hello</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('cssNames.attr names the value span class', testOption({
      opts: { cssNames: { attr: 'val' } },
      mkdn: ': title :: Hello\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__title">title</dt>\n'
          +       '<dd><span class="val string">Hello</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('cssNames.attrbox names the aside class', testOption({
      opts: { cssNames: { attrbox: 'box' } },
      mkdn: ': title :: Hello\n',
      html: '<aside class="box">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__title">title</dt>\n'
          +       '<dd><span class="attr string">Hello</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('cssNames.attrItem names the item div class', testOption({
      opts: { cssNames: { attrItem: 'item' } },
      mkdn: ': title :: Hello\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="item">\n'
          +       '<dt class="key__title">title</dt>\n'
          +       '<dd><span class="attr string">Hello</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('cssNames.key names the dt class prefix', testOption({
      opts: { cssNames: { key: 'k-' } },
      mkdn: ': title :: Hello\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="k-title">title</dt>\n'
          +       '<dd><span class="attr string">Hello</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('an empty css name falls back to the default', testOption({
      opts: { cssNames: { attrbox: '' } },
      mkdn: ': title :: Hello\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__title">title</dt>\n'
          +       '<dd><span class="attr string">Hello</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('attrs.render false strips the attrs and renders no attrbox', testOption({
      opts: { attrs: { render: false } },
      mkdn: ': title :: Hello\n'
          + 'body\n',
      html: '<p>body</p>\n',
    }));

  });

});
