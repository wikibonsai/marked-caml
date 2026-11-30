import assert from 'node:assert/strict';

import { Marked } from 'marked';

import camlExtension from '../../src';


interface RenderCase {
  mkdn: string;
  html: string;
}

describe('contract: caml attrs render as one attrbox above the document', () => {

  const testRender = (params: RenderCase) =>
    (): void => {
      const md: Marked = new Marked(camlExtension());
      assert.strictEqual(md.parse(params.mkdn), params.html);
    };

  describe('success', () => {

    it('attrs at the top become an attrbox and the body renders below it', testRender({
      mkdn: ': title :: How To Read A Book\n'
          + ': tags :: reading, books\n'
          + '\n'
          + '# Notes\n'
          + '\n'
          + 'Some body text.\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__title">title</dt>\n'
          +       '<dd><span class="attr string">How To Read A Book</span></dd>\n'
          +     '</div>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__tags">tags</dt>\n'
          +       '<dd><span class="attr string">reading</span></dd>\n'
          +       '<dd><span class="attr string">books</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n'
          + '<h1>Notes</h1>\n'
          + '<p>Some body text.</p>\n',
    }));

    it('each value type names its span class', testRender({
      mkdn: ': count :: 42\n'
          + ': ratio :: 3.14\n'
          + ': flag :: true\n'
          + ': when :: 2024-01-01\n'
          + ': none :: null\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__count">count</dt>\n'
          +       '<dd><span class="attr int">42</span></dd>\n'
          +     '</div>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__ratio">ratio</dt>\n'
          +       '<dd><span class="attr float">3.14</span></dd>\n'
          +     '</div>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__flag">flag</dt>\n'
          +       '<dd><span class="attr bool">true</span></dd>\n'
          +     '</div>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__when">when</dt>\n'
          +       '<dd><span class="attr time">2024-01-01</span></dd>\n'
          +     '</div>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__none">none</dt>\n'
          +       '<dd><span class="attr null">null</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a comma list keeps a quoted comma inside one value', testRender({
      mkdn: ': tags :: a, b, "c, d"\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__tags">tags</dt>\n'
          +       '<dd><span class="attr string">a</span></dd>\n'
          +       '<dd><span class="attr string">b</span></dd>\n'
          +       '<dd><span class="attr string">&quot;c, d&quot;</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a markdown list gives one value per item', testRender({
      mkdn: ': tags ::\n'
          + '- a\n'
          + '- b\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__tags">tags</dt>\n'
          +       '<dd><span class="attr string">a</span></dd>\n'
          +       '<dd><span class="attr string">b</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a folded block joins its lines', testRender({
      mkdn: ': note :: >\n'
          + '  folded line one\n'
          + '  line two\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__note">note</dt>\n'
          +       '<dd><span class="attr string">folded line one line two<br></span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a literal block keeps its line breaks', testRender({
      mkdn: ': note :: |\n'
          + '  literal one\n'
          + '  literal two\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__note">note</dt>\n'
          +       '<dd><span class="attr string">literal one<br>literal two<br></span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a literal block as the last markdown list item keeps its line breaks', testRender({
      mkdn: ': list ::\n'
          + '- a\n'
          + '- |\n'
          + '  lit one\n'
          + '  lit two\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__list">list</dt>\n'
          +       '<dd><span class="attr string">a</span></dd>\n'
          +       '<dd><span class="attr string">lit one<br>lit two<br></span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a repeated key gathers its values under the first occurrence', testRender({
      mkdn: ': a :: one\n'
          + ': b :: two\n'
          + ': a :: three\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__a">a</dt>\n'
          +       '<dd><span class="attr string">one</span></dd>\n'
          +       '<dd><span class="attr string">three</span></dd>\n'
          +     '</div>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__b">b</dt>\n'
          +       '<dd><span class="attr string">two</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a key with spaces slugs into its dt class', testRender({
      mkdn: ': My Tags :: one\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__my-tags">My Tags</dt>\n'
          +       '<dd><span class="attr string">one</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('an attr with no value renders an empty null span', testRender({
      mkdn: ': key ::\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__key">key</dt>\n'
          +       '<dd><span class="attr null"></span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a wiki value renders as a string span showing the literal wikilink', testRender({
      mkdn: ': a :: [[x]], [[y]]\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__a">a</dt>\n'
          +       '<dd><span class="attr string">[[x]]</span></dd>\n'
          +       '<dd><span class="attr string">[[y]]</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

  });

  describe('edge', () => {

    it('a document with no attrs renders as plain marked', testRender({
      mkdn: 'no attrs here\n',
      html: '<p>no attrs here</p>\n',
    }));

    it('an empty document renders empty', testRender({
      mkdn: '',
      html: '',
    }));

    it('an attr with no trailing line break still renders', testRender({
      mkdn: ': key :: value',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__key">key</dt>\n'
          +       '<dd><span class="attr string">value</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('crlf line endings render the same as lf', testRender({
      mkdn: ': title :: Hello\r\n'
          + 'body\r\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__title">title</dt>\n'
          +       '<dd><span class="attr string">Hello</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n'
          + '<p>body</p>\n',
    }));

    it('an attr between prose lines moves to the attrbox and splits the paragraph', testRender({
      mkdn: 'prose\n'
          + ': key :: value\n'
          + 'more\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__key">key</dt>\n'
          +       '<dd><span class="attr string">value</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n'
          + '<p>prose</p>\n'
          + '<p>more</p>\n',
    }));

    it('html in a key and a value is escaped', testRender({
      mkdn: ': <b>k</b> :: <i>v</i>\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__bkb">&lt;b&gt;k&lt;/b&gt;</dt>\n'
          +       '<dd><span class="attr string">&lt;i&gt;v&lt;/i&gt;</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('an attr inside a bullet list item stays list text', testRender({
      mkdn: '- : key :: value\n',
      html: '<ul>\n'
          +   '<li>: key :: value</li>\n'
          + '</ul>\n',
    }));

    it('an attr inside a numbered list item stays list text', testRender({
      mkdn: '1. : key :: value\n',
      html: '<ol>\n'
          +   '<li>: key :: value</li>\n'
          + '</ol>\n',
    }));

    it('an attr inside a blockquote stays quote text', testRender({
      mkdn: '> : key :: value\n',
      html: '<blockquote>\n'
          +   '<p>: key :: value</p>\n'
          + '</blockquote>\n',
    }));

    it('an attr inside an indented code block stays code', testRender({
      mkdn: '    : key :: value\n',
      html: '<pre><code>: key :: value\n'
          + '</code></pre>\n',
    }));

    it('an attr inside a fenced code block stays code', testRender({
      mkdn: '```\n'
          + ': key :: value\n'
          + '```\n',
      html: '<pre><code>: key :: value\n'
          + '</code></pre>\n',
    }));

    it('an unprefixed attr behind a numbered list marker stays list text', testRender({
      mkdn: '1. key :: value\n',
      html: '<ol>\n'
          +   '<li>key :: value</li>\n'
          + '</ol>\n',
    }));

    it('an attr inside an inline code span that spans lines stays code', testRender({
      mkdn: '`a\n'
          + ': key :: value\n'
          + '`\n',
      html: '<p><code>a : key :: value </code></p>\n',
    }));

    it('an attr inside an inline code span stays code', testRender({
      mkdn: '`code : key :: value` x\n',
      html: '<p><code>code : key :: value</code> x</p>\n',
    }));

    it('more than one space after the separator is prose, not an attr', testRender({
      mkdn: ': key ::  value\n',
      html: '<p>: key ::  value</p>\n',
    }));

    it('a labelled wikilink value is prose, not an attr', testRender({
      mkdn: ': a :: [[x|label]]\n',
      html: '<p>: a :: [[x|label]]</p>\n',
    }));

    it('a header wikilink value is prose, not an attr', testRender({
      mkdn: ': a :: [[x#h]]\n',
      html: '<p>: a :: [[x#h]]</p>\n',
    }));

    it('a wikilink value followed by text is prose, not an attr', testRender({
      mkdn: ': a :: [[x]].\n',
      html: '<p>: a :: [[x]].</p>\n',
    }));

    it('an attrbox already in the page blocks a second one and the attr is dropped', testRender({
      mkdn: '<aside class="attrbox">x</aside>\n'
          + '\n'
          + ': key :: value\n',
      html: '<aside class="attrbox">x</aside>\n'
          + '\n'
          + '\n',
    }));

  });

  describe('edge: repeated parses', () => {

    it('one instance parsing twice renders only the attrs of each document', () => {
      const md: Marked = new Marked(camlExtension());
      const html: string = '<aside class="attrbox">\n'
                         +   '<dl>\n'
                         +     '<div class="attr-item">\n'
                         +       '<dt class="key__second">second</dt>\n'
                         +       '<dd><span class="attr string">two</span></dd>\n'
                         +     '</div>\n'
                         +   '</dl>\n'
                         + '</aside>\n';
      md.parse(': first :: one\n');
      assert.strictEqual(md.parse(': second :: two\n'), html);
    });

    // bug: two concurrent async parses share one module-level attribute collection.
    // input: on new Marked({ async: true }, camlExtension()),
    //        Promise.all([md.parse(': a :: one\n'), md.parse(': b :: two\n')])
    // expected: the first result holds only the 'a' attrbox.
    // actual: both results hold the 'b' attrbox.
    it.skip('concurrent async parses each render their own attrs', async () => {
      const md: Marked = new Marked({ async: true }, camlExtension());
      const htmlA: string = '<aside class="attrbox">\n'
                          +   '<dl>\n'
                          +     '<div class="attr-item">\n'
                          +       '<dt class="key__a">a</dt>\n'
                          +       '<dd><span class="attr string">one</span></dd>\n'
                          +     '</div>\n'
                          +   '</dl>\n'
                          + '</aside>\n';
      const htmlB: string = '<aside class="attrbox">\n'
                          +   '<dl>\n'
                          +     '<div class="attr-item">\n'
                          +       '<dt class="key__b">b</dt>\n'
                          +       '<dd><span class="attr string">two</span></dd>\n'
                          +     '</div>\n'
                          +   '</dl>\n'
                          + '</aside>\n';
      const results: string[] = await Promise.all([
        md.parse(': a :: one\n'),
        md.parse(': b :: two\n'),
      ]);
      assert.deepStrictEqual(results, [htmlA, htmlB]);
    });

  });

});
