/** option types for the marked-caml extension */

// option types

export interface OptAttr {
  render?: boolean;
}

export interface OptCssNames {
  attr?: string;
  attrbox?: string;
  attrItem?: string;
  key?: string;
}

export interface CamlOptions {
  // metadata functions
  addAttr?: (key: string, value: string) => void;
  // render opts
  attrs: OptAttr;
  cssNames: OptCssNames;
}

/** the options a caller passes the extension: any CamlOptions field, each optional */
export interface CamlOptionOverrides {
  // metadata functions
  addAttr?: (key: string, value: string) => void;
  // render opts
  attrs?: OptAttr;
  cssNames?: OptCssNames;
}
