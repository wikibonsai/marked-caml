import { defu } from 'defu';

import type { MarkedExtension } from 'marked';
import type { CamlOptions, OptAttr, OptCssNames } from './types';
import { caml } from './lib/caml';

/** the options a caller passes: each one left out takes its default */
interface CamlExtensionOpts {
  addAttr?: (key: string, value: string) => void;
  attrs?: OptAttr;
  cssNames?: OptCssNames;
}

/** marked extension: parses caml attrs into attrbox html and `attributeCollection` metadata */
function camlExtension(opts: CamlExtensionOpts = {}): MarkedExtension {
  // Set default options
  const defaults: CamlOptions = {
    attrs: {
      render: true,
    },
    cssNames: {
      attr: 'attr',
      attrbox: 'attrbox',
      attrItem: 'attr-item',
      key: 'key__',
    },
    // no resolvers: caml never resolves wikirefs; a co-registered marked-wikirefs upgrades the
    // attr spans (see ./lib/caml). Without wikirefs a wiki value renders as the literal [[fname]].
  };
  // user opts win, defaults fill gaps
  const fullOpts: CamlOptions = defu(opts, defaults) as CamlOptions;
  const extension: MarkedExtension = caml(fullOpts);
  return extension;
}

export default camlExtension;
