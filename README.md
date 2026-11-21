# marked-caml

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![NPM package](https://img.shields.io/npm/v/marked-caml)](https://npmjs.org/package/marked-caml)

A marked plugin to process [caml](https://github.com/wikibonsai/caml-mkdn) -- Colon Attribute Markup Language.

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

For syntax specifications, see the [caml-spec](https://github.com/caml-mkdn/tree/main/spec) repo.

## Options

### `addAttr: (key: string, value: string) => void`

Called once per value as attrs are parsed; use for metadata or indexing.

- Values fire one at a time, in document order. A list value fires once per item.
- An empty value (`: key ::` with no list items following) fires once with `''`, which caml resolves to `null`.
- A repeated key fires again for each new value. For caml's merged data, use `load(content).data` from [caml](https://github.com/wikibonsai/caml).

### `attrs`

These are attrbox-specific options.

#### `attrs.enable`

A boolean property that toggles parsing and rendering attrs on/off.

#### `attrs.render`

A boolean property that toggles rendering attrs on/off. This is useful in the scenario where attrs are used for metadata and not for display purposes; like a yaml-stand-in.

### `cssNames`

CSS classnames may be overridden here.

#### `cssNames.attr`

Classname for attrs. Default is `attr`.

#### `cssNames.attrbox`

Classname for the attrbox. Default is `attrbox`.

#### `cssNames.key`

Classname prefix for attr keys. Default is `key__`.
