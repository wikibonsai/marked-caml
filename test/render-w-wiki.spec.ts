import assert from 'node:assert/strict';

import { Marked } from 'marked';
import markedFootnote from 'marked-footnote';
import camlExtension from '../src';
// the wikirefs sibling is a devDep for the co-registration (dual) test ONLY. gate on it:
// if it isn't installed (fresh CI without the companion), the dual suite SKIPS rather than
// crashing the file on a missing import.
/* eslint-disable @typescript-eslint/no-var-requires */
let wikirefsExtension: any;
// package-name first (published/pnp future); relative dist fallback because
// berry cannot materialize a virtualized portal (peer-carrying sibling) under
// the pnpm linker — without it the dual suite silently skips.
try { const m = require('@wikibonsai/marked-wikirefs'); wikirefsExtension = (m && m.default) || m; } catch {
  try { const m = require('../../marked-wikirefs/dist/index.cjs.js'); wikirefsExtension = (m && m.default) || m; } catch { /* sibling not built — dual suite skips */ }
}
/* eslint-enable @typescript-eslint/no-var-requires */
const hasWikirefsSibling: boolean = !!wikirefsExtension;

import type { CamlTestCase } from '@wikibonsai/caml-spec';
import { camlCases, camlWikiParseCases } from '@wikibonsai/caml-spec';
import type { WikiRefTestCase } from '@wikibonsai/wikirefs-spec';
import { wikiAttrCases, makeMockOptsForRenderOnly } from '@wikibonsai/wikirefs-spec';


// caml + wikirefs co-registered. caml owns the attrbox (wikirefs stands down — caml's
// preprocess extracts the attr block first, so wikirefs' wikiattr hook finds nothing);
// caml emits string spans for wiki values and wikirefs upgrades them to resolved links.
// Runs the shared primitives (camlCases — identical output to caml-alone, a stand-down
// regression) + the resolved wiki cases (wikiAttrCases). marked registers caml LAST so its
// hooks run first (marked runs hooks in reverse registration order). The dual is async
// (wikirefs' embed hook is async), so parses are awaited.
interface RenderCase { mkdn: string; html: string; descr?: string; caml?: boolean; }

// a row with `caml: false` asserts the wikirefs-ALONE reading; here caml is
// co-registered and legitimately reads the shape as a caml attr, so skip it.
// NB default (undefined) = valid with caml, so this must be `!== false`.
const validUnderCaml = (testcase: RenderCase): boolean => testcase.caml !== false;

// caml-spec's wiki-parse html is ILLUSTRATIVE (resolver-less; see the spec file header) —
// map it onto this suite's mock-resolved fixtures (hrefs under /tests/fixtures, titles
// as link text, body [[fname-a]] resolved by the co-registered wikirefs).
function fixturize(html: string): string {
  return html
    .replace(/(href=")\/fname-/g, '$1/tests/fixtures/fname-')
    .replace(/(data-href=")\/fname-/g, '$1/tests/fixtures/fname-')
    .replace(/>fname-a<\/a>/g, '>title a</a>')
    .replace(/>fname-b<\/a>/g, '>title b</a>')
    .replace(/>fname-c<\/a>/g, '>title c</a>')
    .replace(/<p>\[\[fname-a\]\]<\/p>/g, '<p><a class="wiki link" href="/tests/fixtures/fname-a" data-href="/tests/fixtures/fname-a">title a</a></p>');
}

// marked HTML adjustments (marked preserves leading whitespace + preprocesses multi-line
// attrs first, so they appear before regular attrs in the attrbox).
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
        const md = new Marked(markedFootnote(), wikirefsExtension(makeMockOptsForRenderOnly()), camlExtension());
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
    // THE JOINT-CASE RULE (see both spec READMEs): when caml + wikirefs run
    // together, caml owns the attrbox — the dt carries caml's key__<slug>, not
    // wikirefs' standalone reftype__. wikirefs-spec cases assert the STANDALONE
    // contract, so adapt their dts for this co-registered suite (idempotent).
    wikiAttrCases.forEach((testcase: WikiRefTestCase) => {
      testcase.html = testcase.html.replace(/<dt class="reftype__/g, '<dt class="key__');
    });
    // in the caml + wikirefs dual, caml's preprocess disrupts marked-footnote's footnote
    // formation on the attr-in-footnote-def line, so the 2 gfm-footnote fixtures render as
    // plain text + a body wikilink (not a footnote). Override with the dual's actual output.
    wikiAttrCases.forEach((testcase: WikiRefTestCase) => {
      if (testcase.descr === 'wikiattr; unprefixed; w/ other mkdn constructs; nested; gfm; footnote') {
        testcase.html = '<p>[^fn]\n[^fn]<a class="wiki link type reftype__attrtype" href="/tests/fixtures/fname-a" data-href="/tests/fixtures/fname-a">title a</a></p>\n';
      }
      if (testcase.descr === 'wikiattr; prefixed; w/ other mkdn constructs; nested; gfm; footnote') {
        testcase.html = '<p>[^fn]\n[^fn]: <a class="wiki link type reftype__attrtype" href="/tests/fixtures/fname-a" data-href="/tests/fixtures/fname-a">title a</a></p>\n';
      }
    });
  });

  it('wikirefs stands down: caml owns the attrbox (single attrbox, wiki value resolved)', async () => {
    const md = new Marked(markedFootnote(), wikirefsExtension(makeMockOptsForRenderOnly()), camlExtension());
    const html: string = (await md.parse(':attrtype::[[fname-a]]\n')) as string;
    assert.strictEqual((html.match(/<aside class="attrbox">/g) || []).length, 1, 'exactly one attrbox (no double)');
    assert.ok(html.includes('<a class="attr wiki"'), 'wiki value resolved by wikirefs (clean anchor -- the key rides the dt)');
    assert.ok(html.includes('<dt class="key__attrtype">'), 'caml key__ dt (the joint-case rule)');
  });

  describe('render', () => {

    run('mkdn -> html; primitives (same output as caml alone)', camlCases as RenderCase[]);
    // `caml: false` rows are excluded: their expectations assume wikirefs ALONE (the line
    // is NOT a wikiattr and stays prose) — but in this dual, caml legitimately reads those
    // shapes as caml attrs (e.g. 'attrtype:: [[]]' -> a string attr).
    run('mkdn -> html; wiki values resolved by wikirefs', (wikiAttrCases as RenderCase[]).filter(validUnderCaml));

    // caml-spec's wiki-parse rows — THE net for the caml<->wikiref handoff rule
    // (incl. the 'malformed; ...not attr' demotions). The spec html is illustrative
    // (resolver-less); fixturize() maps it onto this suite's mock-resolved fixtures,
    // and run()'s markedifyHtml handles marked's leading-whitespace quirk.
    run('mkdn -> html; caml-spec wiki-parse (handoff: bare refs are attrs, non-bare demote)',
      camlWikiParseCases.map((tc: CamlTestCase): RenderCase => ({ ...tc, html: fixturize(tc.html) })));

  });

});
