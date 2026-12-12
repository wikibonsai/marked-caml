import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import sinon from 'sinon';

import { Marked } from 'marked';

import { makeMockOptsForRenderOnly } from '@wikibonsai/wikirefs-spec';

import camlExtension from '../../src';
// the wikirefs sibling is a devDep for the dual case only:
// when it is not installed, that case skips.

const requireSibling: NodeRequire = createRequire(__filename);
let wikirefsExtension: any;
// package name first; relative dist fallback because berry cannot materialize a virtualized
// portal (a peer-carrying sibling) under the pnpm linker, and without it the dual case skips.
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


let mockOpts: any;
let fakeAddAttr: any;

// the addAttr() callback takes (key, value), no env. a wiki value reports as the literal
// '[[fname]]' both alone and with wikirefs co-registered: caml never resolves, and
// marked-wikirefs re-scans the span text.
describe('metadata', () => {

  beforeEach(() => {
    /* eslint-disable-next-line @typescript-eslint/no-unused-vars */
    function mockAddAttr(key: string, value: string): void { return; }
    mockOpts = {
      addAttr: mockAddAttr,
    };
    fakeAddAttr = sinon.replace(mockOpts, 'addAttr', sinon.fake.returns({}));
  });

  afterEach(() => {
    sinon.restore();
  });

  const testMetaData = (params: any) =>
    async () => {
      const exts: any[] = params.wikirefs
                        ? [wikirefsExtension(makeMockOptsForRenderOnly()), camlExtension(mockOpts)]
                        : [camlExtension(mockOpts)];
      await new Marked(...exts).parse(params.mkdn);
      assert.strictEqual(fakeAddAttr.called, true);
      assert.deepStrictEqual(fakeAddAttr.getCall(0).args, params.args);
    };

  describe('', () => {

    it('basic', testMetaData({
      mkdn: 'attribute::this-is-a-string\n',
      args: ['attribute', 'this-is-a-string'],
    }));

    it('wiki value; caml alone', testMetaData({
      mkdn: 'attrtype::[[fname-a]]\n',
      args: ['attrtype', '[[fname-a]]'],
    }));

    (hasWikirefsSibling ? it : it.skip)('wiki value; caml + wikirefs', testMetaData({
      wikirefs: true,
      mkdn: 'attrtype::[[fname-a]]\n',
      args: ['attrtype', '[[fname-a]]'],
    }));

  });

});
