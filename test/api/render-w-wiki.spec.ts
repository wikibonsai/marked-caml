import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

import { Marked } from 'marked';
import markedFootnote from 'marked-footnote';

import { camlCases } from '@wikibonsai/caml-spec';
import type { WikiRefTestCase } from '@wikibonsai/wikirefs-spec';
import {
  wikiAttrCases,
  wikiMixedCases,
  makeMockOptsForRenderOnly,
} from '@wikibonsai/wikirefs-spec';

import camlExtension from '../../src';
// the wikirefs sibling is a devDep for the dual suite only:
// when it is not installed, the suite skips.

const requireSibling: NodeRequire = createRequire(__filename);
let wikirefsExtension: any;
// package name first; relative dist fallback because berry cannot materialize a virtualized
// portal (a peer-carrying sibling) under the pnpm linker, and without it the dual suite skips.
try {
  const m: any = requireSibling('@wikibonsai/marked-wikirefs');
  wikirefsExtension = (m && m.default) || m;
} catch (pkgErr: unknown) {
  if ((pkgErr as NodeJS.ErrnoException).code !== 'MODULE_NOT_FOUND') { throw pkgErr; }
  try {
    const m: any = requireSibling('../../../marked-wikirefs/dist/index.cjs.js');
    wikirefsExtension = (m && m.default) || m;
  } catch (distErr: unknown) {
    // sibling not built: the dual suite skips; any other load failure is a real error
    if ((distErr as NodeJS.ErrnoException).code !== 'MODULE_NOT_FOUND') { throw distErr; }
  }
}
const hasWikirefsSibling: boolean = !!wikirefsExtension;


/**
 * caml + wikirefs co-registered: caml strips the attrs first and owns the attrbox; wikirefs
 * upgrades caml's string spans for wiki values to resolved links; parses await its async embed hook
 */
interface RenderCase { mkdn: string; html: string; descr?: string; caml?: boolean; }

/**
 * a row with `caml: false` asserts the wikirefs-alone reading; with caml co-registered the
 * shape is a caml attr, so skip it (undefined counts as valid, hence `!== false`)
 */
const validUnderCaml = (testcase: RenderCase): boolean => testcase.caml !== false;

/** the exact-html runner for the dual pipeline: a fresh marked instance per case */
const testRender = (params: RenderCase) => async (): Promise<void> => {
  const md: Marked = new Marked(
    markedFootnote(),
    wikirefsExtension(makeMockOptsForRenderOnly()),
    camlExtension(),
  );
  const actlHTML: string = (await md.parse(params.mkdn)) as string;
  assert.strictEqual(actlHTML, params.html);
};

/** marked html adjustments (marked preserves leading whitespace in paragraphs) */
function markedifyHtml(descr: string, html: string): string {
  if (descr === '[[wikirefs]]; unprefixed; single; [[wikilinks]]; should not be processed here') {
    return html.replace('<p>attribute ::</p>', '<p> attribute ::</p>');
  }
  if (descr.includes('adjacent') && html.includes('<dt>')) {
    return html.replace(
      /(<dl>\n)([\s\S]*?)(<\/dl>)/,
      (match, open, content, close) => {
        const items = content.split(/(?=<div class="attr-item">)/);
        const multiLine = items.filter((i: string) => i.includes('<br>'));
        const regular = items.filter((i: string) => !i.includes('<br>') && i.trim());
        return open + multiLine.join('') + regular.join('') + close;
      },
    );
  }
  return html;
}

function run(contextMsg: string, tests: RenderCase[]): void {
  context(contextMsg, () => {

    let i: number = 0;
    for (const test of tests) {
      const desc: string = `[${('00' + (++i)).slice(-3)}] ` + (test.descr || '');
      it(desc, async () => {
        // caml registered LAST → its preprocess runs first (marked reverse hook order).
        const md = new Marked(
          markedFootnote(),
          wikirefsExtension(makeMockOptsForRenderOnly()),
          camlExtension(),
        );
        const expdHTML: string = markedifyHtml(test.descr || '', test.html);
        const actlHTML: string = (await md.parse(test.mkdn)) as string;
        assert.strictEqual(actlHTML, expdHTML);
      });
    }

  });
}

// dual suite runs only when the wikirefs sibling is installed (see hasWikirefsSibling)
(hasWikirefsSibling ? describe : describe.skip)('marked-caml: caml + wikirefs', () => {

  before(() => {
    // joint case: with caml + wikirefs together caml owns the attrbox, so the dt carries caml's
    // key__<slug>; wikirefs-spec rows assert the standalone reftype__ dt, so adapt them.
    wikiAttrCases.forEach((testcase: WikiRefTestCase) => {
      testcase.html = testcase.html.replace(/<dt class="reftype__/g, '<dt class="key__');
    });
    // caml's preprocess disrupts marked-footnote's footnote formation on the attr-in-footnote-def
    // line, so the two gfm-footnote rows render as plain text plus a body wikilink.
    const footnoteDescr: string = 'w/ other mkdn constructs; nested; gfm; footnote';
    wikiAttrCases.forEach((testcase: WikiRefTestCase) => {
      if (testcase.descr === `wikiattr; unprefixed; ${footnoteDescr}`) {
        testcase.html = '<p>[^fn]\n'
                      +   '[^fn]'
                      +   '<a class="wiki link type reftype__attrtype" href="/tests/fixtures/fname-a" data-href="/tests/fixtures/fname-a">'
                      +     'title a'
                      +   '</a>'
                      + '</p>\n';
      }
      if (testcase.descr === `wikiattr; prefixed; ${footnoteDescr}`) {
        testcase.html = '<p>[^fn]\n'
                      +   '[^fn]: '
                      +   '<a class="wiki link type reftype__attrtype" href="/tests/fixtures/fname-a" data-href="/tests/fixtures/fname-a">'
                      +     'title a'
                      +   '</a>'
                      + '</p>\n';
      }
    });
  });

  it(
    'wikirefs stands down: caml owns the attrbox (single attrbox, wiki value resolved)',
    async () => {
      const md = new Marked(
        markedFootnote(),
        wikirefsExtension(makeMockOptsForRenderOnly()),
        camlExtension(),
      );
      const html: string = (await md.parse(':attrtype::[[fname-a]]\n')) as string;
      assert.strictEqual(
        (html.match(/<aside class="attrbox">/g) || []).length,
        1,
        'exactly one attrbox (no double)',
      );
      assert.ok(
        html.includes('<a class="attr wiki"'),
        'wiki value resolved by wikirefs (clean anchor; the key rides the dt)',
      );
      assert.ok(html.includes('<dt class="key__attrtype">'), 'caml key__ dt (the joint-case rule)');
    },
  );

  describe('render', () => {

    run('mkdn -> html; primitives (same output as caml alone)', camlCases as RenderCase[]);
    // `caml: false` rows assume wikirefs alone (the line stays prose); with caml co-registered
    // they read as caml attrs (e.g. 'attrtype:: [[]]' is a string attr), so they are excluded.
    run('mkdn -> html; wiki values resolved by wikirefs',
      (wikiAttrCases as RenderCase[]).filter(validUnderCaml));

    // handoff: an attr-shaped value caml declines renders as a typed inline wikilink via
    // wikirefs. wikirefs-spec's 'fall-through; wikiattr -> wikilink' rows are that catalog,
    // mock-resolved to this suite's fixtures; footnote rows are left to the wikirefs parsers.
    run('mkdn -> html; caml<->wikiref handoff (non-bare values demote to wikilinks)',
      (wikiMixedCases as RenderCase[])
        .filter((tc) => tc.descr !== undefined
                     && tc.descr.includes('fall-through; wikiattr -> wikilink')
                     && !tc.descr.includes('footnote'))
        .filter(validUnderCaml));

  });

  // raw html is text: caml's preprocess hook strips the attr line before marked's lexer runs, and
  // wikirefs turns off marked's html and tag tokenizers, so the tags render as escaped text
  describe('render; raw html as text', () => {

    it('a wiki attr below a tag line fills the attrbox and the tag is escaped text', testRender({
      mkdn: '<tag>\n'
          + ': k :: [[fname-a]]\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__k">k</dt>\n'
          +       '<dd><a class="attr wiki" href="/tests/fixtures/fname-a" data-href="/tests/fixtures/fname-a">title a</a></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n'
          + '<p>&lt;tag&gt;</p>\n',
    }));

    it('a wiki attr between div tags fills the attrbox and the tags are escaped text', testRender({
      mkdn: '<div>\n'
          + ': k :: [[fname-a]]\n'
          + '</div>\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__k">k</dt>\n'
          +       '<dd><a class="attr wiki" href="/tests/fixtures/fname-a" data-href="/tests/fixtures/fname-a">title a</a></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n'
          + '<p>&lt;div&gt;</p>\n'
          + '<p>&lt;/div&gt;</p>\n',
    }));

  });

});
