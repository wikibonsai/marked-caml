/**
 * marked extension for caml attrs: the preprocess hook strips `: key :: value` lines out of
 * the markdown into `attributeCollection`; the postprocess hook prepends them as one attrbox
 */
import type { MarkedExtension } from 'marked';

import type { CamlValData } from '@wikibonsai/caml';
import * as CAML from '@wikibonsai/caml';
import * as twine from '@wikibonsai/twine-utils';

import type { CamlOptions } from '../types';


// exported for test access
export let attributeCollection: Record<string, CamlValData[]> = {};

export function caml(opts: CamlOptions): MarkedExtension {

  // helpers

  function addToCollection(key: string, item: CamlValData): void {
    if (!attributeCollection[key]) {
      attributeCollection[key] = [];
    }
    attributeCollection[key].push(item);
    // metadata callback
    if (opts.addAttr) {
      opts.addAttr(key, item.string);
    }
  }

  /**
   * Get display text for a resolved CAML value.
   * For multi-line strings (folded/literal), use the resolved value.
   * For everything else, use the string representation.
   * Note-derived text is escaped at this render boundary, BEFORE the
   * newline->br conversion so the <br> survives.
   */
  function displayText(item: CamlValData): string {
    let text: string;
    if (item.string && item.string.includes('\n')) {
      text = String(item.value);
    } else {
      text = item.string;
    }
    return twine.escapeHTML(text).replace(/\n/g, '<br>');
  }

  /**
   * Render the attrbox HTML from the collected attributes.
   */
  function renderAttributeBox(): string {
    if (Object.keys(attributeCollection).length === 0) {
      return '';
    }

    let html: string = `<aside class="${opts.cssNames.attrbox || 'attrbox'}">\n`;
    html += '<dl>\n';

    for (const key in attributeCollection) {
      html += '<div class="' + (opts.cssNames.attrItem || 'attr-item') + '">\n';
      // the dt class is the cssNames.key prefix + the key's slug;
      // the note-derived key is escaped here.
      const keyCls: string = `${opts.cssNames.key || 'key__'}${twine.slugify(key)}`;
      html += `<dt class="${keyCls}">`
            +   twine.escapeHTML(key)
            + '</dt>\n';
      for (const item of attributeCollection[key]) {
        // a wiki value renders as a plain string span (the 'string' type class) showing the literal
        // [[fname]]; a co-registered marked-wikirefs upgrades those spans to links.
        const typeCls: string = (item.type === 'wiki') ? 'string' : item.type;
        const display: string = displayText(item);
        const valCls: string = `${opts.cssNames.attr || 'attr'} ${typeCls}`;
        html += '<dd>'
              +   `<span class="${valCls}">`
              +     display
              +   '</span>'
              + '</dd>\n';
      }
      html += '</div>\n';
    }

    html += '</dl>\n'
          + '</aside>\n';
    return html;
  }

  /**
   * Parse a comma-separated value string into individual value items,
   * respecting quoted strings.
   */
  function parseCommaValues(valText: string): CamlValData[] {
    const items: CamlValData[] = [];
    let curVal: string = '';
    let inDoubleQuote: boolean = false;
    let inSingleQuote: boolean = false;
    for (const char of valText) {
      if ((!inDoubleQuote && !inSingleQuote) && (char === ',')) {
        const trimmed: string = curVal.trim();
        if (trimmed.length > 0) {
          items.push(CAML.resolve(trimmed));
        }
        curVal = '';
        continue;
      }
      if (/"/.test(char)) { inDoubleQuote = !inDoubleQuote; }
      if (/'/.test(char)) { inSingleQuote = !inSingleQuote; }
      curVal += char;
    }
    // last value
    const trimmed: string = curVal.trim();
    if (trimmed.length > 0) {
      items.push(CAML.resolve(trimmed));
    }
    return items;
  }

  /**
   * Parse mkdn-separated list items.
   * The listText starts with \n and contains lines like "- value".
   */
  function parseMkdnList(listText: string): CamlValData[] {
    const items: CamlValData[] = [];
    const lines: string[] = listText.split('\n');

    for (let i: number = 0; i < lines.length; i++) {
      const line: string = lines[i];
      const m: RegExpExecArray | null = CAML.RGX.LINE.LIST_ITEM.exec(line);
      if (m) {
        const val: string = m[2];
        // Check if this list item is a multi-line block marker
        if (new RegExp('^' + CAML.RGX.MARKER.MLINE_STR.source + '$').test(val.trim())) {
          const marker: string = val.trim();
          const contentLines: string[] = [];
          const pendingEmpty: string[] = [];
          i++;
          while (i < lines.length) {
            const nextLine: string = lines[i];
            // continuation line must be indented
            if (/^\s+\S/.test(nextLine)) {
              // Flush pending empty lines
              contentLines.push(...pendingEmpty);
              pendingEmpty.length = 0;
              contentLines.push(nextLine);
              i++;
            } else if (nextLine.trim().length === 0) {
              // Could be trailing or in-between empty lines
              pendingEmpty.push(nextLine);
              i++;
            } else {
              i--; // back up so outer loop processes this line
              break;
            }
          }
          // Build resolve input
          // Use full trailing newlines for correct value, fix string to strip one
          const trailingNewlines: string = pendingEmpty.length > 0
                                         ? '\n'.repeat(pendingEmpty.length)
                                         : '';
          const trimmedTrailingNewlines: string = pendingEmpty.length > 1
                                                ? '\n'.repeat(pendingEmpty.length - 1)
                                                : '';
          const resolveInput: string = contentLines.length > 0
                                     ? marker + '\n' + contentLines.join('\n') + trailingNewlines
                                     : marker + '\n';
          const isKeepMode: boolean = marker.endsWith('+');
          const mlineItem: CamlValData = CAML.resolve(resolveInput);
          const keptNewlines: string = isKeepMode ? trailingNewlines : trimmedTrailingNewlines;
          mlineItem.string = contentLines.length > 0
                           ? marker + '\n' + contentLines.join('\n') + keptNewlines
                           : marker + '\n';
          items.push(mlineItem);
        } else {
          items.push(CAML.resolve(val));
        }
      }
    }

    return items;
  }

  /**
   * Check if a position in the markdown is at the "top level"
   * (not inside a code block, blockquote, list item, etc.)
   */
  function isTop(content: string, position: number, matchedText: string): boolean {
    if (position < 0 || position >= content.length) {
      return false;
    }

    const firstLine: string = matchedText.split('\n')[0];

    // Bullet list item (- * +)
    if (/^ *[-*+]\s/.test(firstLine)) {
      return false;
    }
    // Numbered list item
    if (/^ *\d+[.)]\s/.test(firstLine)) {
      return false;
    }
    // Blockquote
    if (/^ *>\s/.test(firstLine)) {
      return false;
    }
    // Indented code block (4+ spaces or tab)
    if (/^ {4,}|\t/.test(firstLine)) {
      return false;
    }

    // Fenced code block
    if (content.includes('```')) {
      const beforeMatch: string = content.substring(0, position);
      const blockMarkers: number = (beforeMatch.match(/```/g) || []).length;
      if (blockMarkers % 2 !== 0) {
        return false;
      }
    }

    // Inline code span
    if (content.includes('`')) {
      const beforeMatch: string = content.substring(0, position);
      const backticksBefore: number = (beforeMatch.match(/`/g) || []).length;
      const afterMatch: string = content.substring(position);
      const backticksAfter: number = (afterMatch.match(/`/g) || []).length;
      if (backticksBefore % 2 !== 0 && backticksAfter > 0) {
        return false;
      }
    }

    return true;
  }

  return {
    extensions: [],
    hooks: {
      preprocess(markdown: string): string {
        // Reset attribute collection for each parse
        attributeCollection = {};

        // normalize CRLF to LF (marked does not before this hook): multi-line block detection
        // keys off the '\n' right after the >/| indicator.
        markdown = markdown.replace(/\r\n/g, '\n');

        let modified: string = markdown;
        const replacements: { start: number; end: number; replacement: string }[] = [];
        const handledPositions: Set<number> = new Set();
        // both passes buffer into pending with source offsets, then flush in source order
        // (insertion order is render order)
        const pending: { start: number; key: string; item: CamlValData }[] = [];

        // 1. First pass: handle multi-line single attributes (`:key:: >\n  content\n`)
        //    These are standalone CAML attrs whose value is a multi-line block
        const mlineSingleRgx: RegExp = new RegExp(CAML.RGX.MLINE.SINGLE.source, 'gim');
        let mlineMatch: RegExpExecArray | null;

        while ((mlineMatch = mlineSingleRgx.exec(markdown)) !== null) {
          const fullMatch: string = mlineMatch[0];
          const key: string = mlineMatch[1].trim();
          const marker: string = mlineMatch[2];
          const content: string = mlineMatch[3];
          const start: number = mlineMatch.index;

          if (!isTop(markdown, start, fullMatch)) { continue; }

          // Build the string for resolve
          // The regex captures one trailing \n as "document end". For blocks with
          // meaningful trailing newlines (folded > trailing space), we need to preserve
          // the extra \n for resolve, then fix the string field.
          const trimmedContent: string = content.replace(/\n$/, '');
          const hasContentLines: boolean = /\S/.test(content);
          const isKeepMode: boolean = marker.endsWith('+');
          // Empty blocks: use trimmed content. Content blocks: use full content for value
          const resolveInput: string = hasContentLines
                                     ? ' ' + marker + '\n' + content
                                     : ' ' + marker + '\n' + trimmedContent;
          const item: CamlValData = CAML.resolve(resolveInput);
          // string field: keep mode preserves all trailing newlines; otherwise a trailing blank
          // line before more content is a separator (strip all) and at EOF the single '\n' stays.
          const followedByContent: boolean = /\S/.test(markdown.slice(start + fullMatch.length));
          const stringContent: string = isKeepMode
                                      ? content
                                      : (followedByContent ? content.replace(/\n+$/, '') : content.replace(/\n$/, ''));
          item.string = ' ' + marker + '\n' + stringContent;
          pending.push({ start, key, item });

          handledPositions.add(start);
          replacements.push({
            start: start,
            end: start + fullMatch.length,
            replacement: '',
          });
        }

        // 2. Second pass: handle standard CAML attributes
        //    CAML.RGX.CAML matches both inline values and mkdn-separated lists
        const camlRgx: RegExp = new RegExp(CAML.RGX.CAML.source, 'gim');
        let camlMatch: RegExpExecArray | null;

        while ((camlMatch = camlRgx.exec(markdown)) !== null) {
          const fullMatch: string = camlMatch[0];
          const key: string = camlMatch[1].trim();
          const valText: string = camlMatch[2];
          const start: number = camlMatch.index;

          // Skip if already handled as multi-line
          if (handledPositions.has(start)) { continue; }
          if (!isTop(markdown, start, fullMatch)) { continue; }

          // ']]' followed by a non-comma, non-']' char ('[[target]].', '[[a]],[[b]] text') is a
          // typed wikilink or trailing prose, not an attr; a padded list '[[a]] , [[b]]' stays one.
          if (valText && /\]\][ \t]*[^\s,\]]/.test(valText)) { continue; }
          // a labelled wikilink ('[[target|label]]') is a typed wikilink, not an attr: caml stands
          // down so wikirefs renders it. A bare '[[target]]' stays an attr.
          if (valText && /\[\[[^\]]*\|[^\]]*\]\]/.test(valText)) { continue; }
          // a header wikilink ('[[target#header]]') is a section link, not an attr: caml stands
          // down so wikirefs renders it.
          if (valText && /\[\[[^\]]*#[^\]]*\]\]/.test(valText)) { continue; }
          // at most one space after '::' (more is not an attr); a newline-led mkdn list is fine.
          if (/::[ \t]{2,}/.test(fullMatch)) { continue; }

          let items: CamlValData[];

          if (valText.startsWith('\n')) {
            // mkdn-separated list: value starts with newline followed by list items
            // Check if any list item ends with a multi-line marker (>, |, >-, >|)
            const lastListItem: string = valText.trimEnd().split('\n').pop() || '';
            const mkdnMlineCheck: RegExpExecArray | null = new RegExp(
              '^\\s*[+*-]\\s+' + CAML.RGX.MARKER.MLINE_STR.source + '\\s*$',
            ).exec(lastListItem);
            if (mkdnMlineCheck) {
              // The CAML regex didn't capture the indented content lines
              // Look ahead in source for continuation
              const afterMatch: string = markdown.substring(start + fullMatch.length);
              // Collect all the indented/empty lines after the CAML match
              const extraMatch: RegExpExecArray | null = /^((?:\s+\S[^\n]*\n|\s*\n)*)/m.exec(afterMatch);
              const extraConsumed: number = extraMatch ? extraMatch[0].length : 0;
              const mlineExtraContent: string = afterMatch.substring(0, extraConsumed);
              // Rebuild valText with the continuation content appended
              const extendedValText: string = valText + mlineExtraContent;
              items = parseMkdnList(extendedValText);
              // Update replacement to cover extra consumed content
              replacements.push({
                start: start,
                end: start + fullMatch.length + extraConsumed,
                replacement: '',
              });
              if (items.length > 0) {
                for (const item of items) {
                  pending.push({ start, key, item });
                }
              }
              continue;
            } else {
              items = parseMkdnList(valText);
            }
          } else if (valText.trim().length === 0) {
            // no value follows: an empty value, which resolves to null
            items = [CAML.resolve('')];
          } else {
            // inline value (single or comma-separated)
            // multi-line indicators in comma lists are treated as literal strings
            items = parseCommaValues(valText);
          }

          if (items.length === 0) { continue; }

          for (const item of items) {
            pending.push({ start, key, item });
          }

          replacements.push({
            start: start,
            end: start + fullMatch.length,
            replacement: '',
          });
        }

        // flush the buffered attrs in SOURCE order (stable for same-key items)
        pending.sort((a, b) => a.start - b.start);
        for (const p of pending) {
          addToCollection(p.key, p.item);
        }

        // Apply replacements in reverse order
        replacements.sort((a, b) => b.start - a.start);
        for (const r of replacements) {
          modified =
            modified.substring(0, r.start) +
            r.replacement +
            modified.substring(r.end);
        }

        return modified;
      },

      postprocess(html: string): string {
        // Render attribute box
        const attrboxHtml: string = renderAttributeBox();
        const doRender: boolean = !!(opts.attrs && opts.attrs.render !== false);
        const hasAttrbox: boolean = html.includes(`class="${opts.cssNames?.attrbox || 'attrbox'}"`);

        const result: string = (doRender && attrboxHtml && !hasAttrbox)
                             ? attrboxHtml + html
                             : html;

        return result;
      },
    },
  };
}
