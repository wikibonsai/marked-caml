# marked-caml

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![underhood: no magic](https://underhood-badge.netlify.app/badges/code-only.svg)](https://underhood-badge.netlify.app)
[![NPM package](https://img.shields.io/npm/v/@wikibonsai/marked-caml)](https://npmjs.org/package/@wikibonsai/marked-caml)

A [marked](https://marked.js.org/) extension to process [caml](https://github.com/wikibonsai/caml) (Colon Attribute Markup Language) attributes.

Note that this plugin only parses the input -- it is up to you to handle and store metadata.

🕸 Weave a semantic web in your [🎋 WikiBonsai](https://github.com/wikibonsai/wikibonsai) digital garden.

## Install

Install with [npm](https://docs.npmjs.com/cli/v9/commands/npm-install):

```
$ npm install @wikibonsai/marked-caml
```

## Use

```js
import { marked } from 'marked';
import camlExtension from '@wikibonsai/marked-caml';

// Add the caml extension to marked
marked.use(camlExtension(options));

// Now parse markdown with caml attributes
const html = marked.parse(':caml::attributes\n');
```

Require style imports work as well:

```js
const camlExtension = require('@wikibonsai/marked-caml');

// if you encounter issues, try:
const camlExtension = require('@wikibonsai/marked-caml').default;

```

## Syntax

For syntax specifications, see the [caml-spec](https://github.com/wikibonsai/caml/tree/main/spec) folder of the caml repo.

## System

The extension merges the caller's options over the defaults and hands marked two hooks. The preprocess hook strips `: key :: value` lines out of the markdown into a collection and reports each value through `addAttr`; the postprocess hook renders that collection as one attrbox ahead of the html. Attr syntax, value typing, and each mkdn list's extent (`walkList`) come from [caml](https://github.com/wikibonsai/caml), slugs and escaping from [twine-utils](https://github.com/wikibonsai/twine-utils).

Raw html is text to the attr pass: the preprocess hook reads attr lines before marked's lexer runs, so an html block does not hide an attr line beside or inside it. The tags render as marked renders raw html, or as escaped text when [marked-wikirefs](https://github.com/wikibonsai/marked-wikirefs) is registered on the same instance.

```mermaid
%% wb:diagram system
%% wb:unbound consumers
%% wb:role purple = owns state
%% wb:role green = reads state
flowchart TB
    subgraph hooks[" "]
        postprocess["<b>postprocess</b><br/>renders the collection as one attrbox ahead of the html<br/>owns: the attrbox markup<hr/><i>src/lib/caml.ts</i>"]
        preprocess["<b>preprocess</b><br/>strips attrs out of the markdown and resolves each value<br/>owns: attributeCollection<hr/><i>src/lib/caml.ts</i>"]
    end

    extension["<b>extension</b><br/>merges the caller's options over the defaults<br/>owns: the option defaults<hr/><i>src/index.ts, src/types.ts</i>"]

    consumers["<b>consumers</b><br/>own the marked instance and the metadata"]

    preprocess -->|"markdown in, attrs out"| postprocess
    hooks -.->|"merged options in, MarkedExtension out"| extension
    extension -.->|"options in, MarkedExtension out"| consumers
    preprocess -.->|"markdown in, stripped markdown and addAttr calls out"| consumers
    postprocess -->|"html in, html with attrbox out"| consumers

    style hooks stroke:#9b7fc7,stroke-width:2px,fill:none
    style postprocess stroke:#4f9d69,stroke-width:2px,fill:none
    style consumers stroke-dasharray:6 4,fill:none
```

## Options

### `addAttr: (key: string, value: string) => void`

Called once per value as attrs are parsed; use for metadata or indexing.

- Values fire one at a time, in document order. A list value fires once per item.
- An empty value (`: key ::` with no list items following) fires once with `''`, which caml resolves to `null`.
- A repeated key fires again for each new value. For caml's merged data, use `load(content).data` from [caml](https://github.com/wikibonsai/caml).

### `attrs`

These are attrbox-specific options.

#### `attrs.render`

A boolean property that toggles rendering attrs on/off. This is useful in the scenario where attrs are used for metadata and not for display purposes; like a yaml-stand-in.

### `cssNames`

CSS classnames may be overridden here.

#### `cssNames.attr`

Classname for attrs. Default is `attr`.

#### `cssNames.attrbox`

Classname for the attrbox. Default is `attrbox`.

#### `cssNames.attrItem`

Classname for the block that holds one key and its values. Default is `attr-item`.

#### `cssNames.key`

Classname prefix for attr keys. Default is `key__`.
