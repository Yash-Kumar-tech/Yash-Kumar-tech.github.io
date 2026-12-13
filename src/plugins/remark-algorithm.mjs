import { visit } from 'unist-util-visit';

/**
 * Remark plugin: typeset pseudo-code written in a fenced block tagged `algorithm`.
 *
 *     ```algorithm
 *     title: Asynchronous inference control-loop
 *     Input: horizon $T$, chunk size $H_a$
 *     for $t$ to $H_a$ do
 *       $a_t \leftarrow$ @PopFront($\mathbf{A}_t$)      // pop the next action
 *       if $|\mathbf{A}_t| / H_a < g$ then
 *         `async_handle` $\leftarrow$ @AsyncInfer($o_{t+1}$)
 *       end if
 *     end for
 *     ```
 *
 * Syntax (one statement per line, blank lines ignored):
 *  - `title: ...`          optional first line; the header reads "Algorithm N  <title>" (N counts per page)
 *  - `$...$`               inline LaTeX, rendered by rehype-katex
 *  - `**bold**`            bold text; `` `code` `` monospace; `@Name` small caps (function names)
 *  - `// comment`          right-hand comment column, shown with a leading triangle (needs whitespace before //)
 *  - indentation           comes from the block structure, not from leading spaces:
 *                          for / while / loop / if / function / procedure / repeat open a block,
 *                          `else` / `else if` / `elif` re-open it, `end ...` / `until ...` close it
 *  - keywords              for/while/if/else/end/return/until/repeat/function/procedure and a trailing
 *                          then/do are bolded automatically, as are `to`/`in` on a for line and labels
 *                          such as `Input:`, `Output:`, `Require:`, `Ensure:`, `Init:`
 *
 * The block becomes a <div class="algorithm"> (styled in global.css). Math is emitted as the same
 * `span.language-math.math-inline` nodes remark-math produces, so rehype-katex renders it.
 */

const OPENERS = /^(for|while|loop|if|function|procedure|repeat)\b/i;
const MIDDLES = /^(else\s+if|elif|else)\b/i;
const CLOSERS = /^(end\b|until\b)/i;
const LABELS = /^(Input|Output|Require|Ensure|Init|Data|Result|Returns?):/;

const el = (tagName, className, children = [], properties = {}) => ({
  type: 'element',
  tagName,
  properties: { ...(className ? { className: Array.isArray(className) ? className : [className] } : {}), ...properties },
  children,
});
const text = (value) => ({ type: 'text', value });
const math = (tex) => el('span', ['language-math', 'math-inline'], [text(tex)]);

/** Splits a string at unescaped `$` into alternating text / math segments. */
function splitMath(s) {
  const parts = [];
  let buf = '';
  let inMath = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && s[i + 1] === '$') {
      buf += inMath ? '\\$' : '$';
      i++;
    } else if (ch === '$') {
      parts.push({ math: inMath, value: buf });
      buf = '';
      inMath = !inMath;
    } else buf += ch;
  }
  parts.push({ math: false, value: inMath ? '$' + buf : buf });
  return parts.filter((p) => p.value !== '');
}

/** Index of the first `//` comment marker that sits outside math and backticks and follows whitespace. */
function commentIndex(line) {
  let inMath = false;
  let inCode = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '\\') i++;
    else if (ch === '$' && !inCode) inMath = !inMath;
    else if (ch === '`' && !inMath) inCode = !inCode;
    else if (!inMath && !inCode && ch === '/' && line[i + 1] === '/' && (i === 0 || /\s/.test(line[i - 1]))) return i;
  }
  return -1;
}

/** Inline markup for a plain-text segment: **bold**, `code`, @SmallCaps. `kw` marks keyword text as bold. */
function inlineText(value, forceBold = false) {
  const out = [];
  const re = /\*\*(.+?)\*\*|`([^`]+)`|@([A-Za-z_][A-Za-z0-9_]*)/g;
  let last = 0;
  let m;
  const plain = (s) => {
    if (!s) return;
    out.push(forceBold ? el('strong', null, [text(s)]) : text(s));
  };
  while ((m = re.exec(value))) {
    plain(value.slice(last, m.index));
    if (m[1] !== undefined) out.push(el('strong', null, [text(m[1])]));
    else if (m[2] !== undefined) out.push(el('code', 'algorithm-code-inline', [text(m[2])]));
    else out.push(el('span', 'algorithm-sc', [text(m[3])]));
    last = m.index + m[0].length;
  }
  plain(value.slice(last));
  return out;
}

/** Turns one statement (comment already removed) into hast nodes with keyword bolding applied. */
function statement(line) {
  const first = line.trimStart();
  const parts = splitMath(first);
  const kind = LABELS.test(first) ? 'label' : /^end\b/i.test(first) ? 'end' : /^for\b/i.test(first) ? 'for' : null;
  const out = [];

  parts.forEach((p, idx) => {
    if (p.math) return out.push(math(p.value));
    let v = p.value;
    const isFirst = idx === 0;
    const isLast = idx === parts.length - 1;
    // keyword prefix on the first segment
    if (isFirst) {
      const label = v.match(LABELS);
      const lead = !label && v.match(/^(else\s+if|elif|else|if|while|for|loop|function|procedure|repeat|until|return|end(?:\s+(?:for|while|if|loop|function|procedure))?)\b/i);
      const head = label ? label[0] : lead ? lead[0] : '';
      if (head) {
        out.push(el('strong', null, [text(head)]));
        v = v.slice(head.length);
      }
    }
    // trailing then / do
    let tail = '';
    if (isLast) {
      const t = v.match(/\s+(then|do)\s*$/i);
      if (t) {
        tail = t[0];
        v = v.slice(0, v.length - tail.length);
      }
    }
    // `to` / `in` inside a for line
    if (kind === 'for') {
      const bits = v.split(/\b(to|in)\b/);
      bits.forEach((b, i) => (i % 2 ? out.push(el('strong', null, [text(b)])) : out.push(...inlineText(b))));
    } else {
      out.push(...inlineText(v, kind === 'end'));
    }
    if (tail) out.push(el('strong', null, [text(tail)]));
  });
  return out;
}

function typeset(value, number) {
  const raw = value.replace(/\r\n/g, '\n').split('\n').map((l) => l.replace(/\s+$/, ''));
  let title = '';
  const body = [];
  for (const l of raw) {
    if (!l.trim()) continue;
    const t = !body.length && !title ? l.match(/^title:\s*(.+)$/i) : null;
    if (t) title = t[1];
    else body.push(l);
  }

  let depth = 0;
  const rows = body.map((l, i) => {
    const c = commentIndex(l);
    const code = (c >= 0 ? l.slice(0, c) : l).trim();
    const comment = c >= 0 ? l.slice(c + 2).trim() : '';
    let d = depth;
    if (CLOSERS.test(code)) {
      depth = Math.max(0, depth - 1);
      d = depth;
    } else if (MIDDLES.test(code)) {
      d = Math.max(0, depth - 1);
    } else if (OPENERS.test(code)) {
      depth += 1;
    }
    const commentNodes = comment
      ? [el('span', 'algorithm-tri', [text('▷')]), ...splitMath(comment).flatMap((p) => (p.math ? [math(p.value)] : inlineText(p.value)))]
      : [];
    return el('div', 'algorithm-row', [
      el('span', 'algorithm-no', [text(`${i + 1}:`)]),
      el('span', commentNodes.length ? 'algorithm-code' : ['algorithm-code', 'algorithm-wide'], statement(code)),
      ...(commentNodes.length ? [el('span', 'algorithm-comment', commentNodes)] : []),
    ], { style: `--depth:${d}` });
  });

  const head = el('div', 'algorithm-head', [
    el('strong', 'algorithm-label', [text(`Algorithm ${number}`)]),
    ...(title ? [el('span', 'algorithm-title', inlineText(title).concat([]))] : []),
  ]);
  return [head, el('div', 'algorithm-body', rows)];
}

export function remarkAlgorithm() {
  return (tree) => {
    let n = 0;
    visit(tree, 'code', (node) => {
      if (node.lang !== 'algorithm') return;
      n += 1;
      // A `code` node would be wrapped in <pre> by remark-rehype; a paragraph-type node is not.
      const value = node.value;
      node.type = 'paragraph';
      node.children = [];
      delete node.value;
      delete node.lang;
      delete node.meta;
      node.data = {
        hName: 'div',
        hProperties: { className: ['algorithm', 'not-prose'], role: 'group', 'aria-label': `Algorithm ${n}` },
        hChildren: typeset(value, n),
      };
    });
  };
}
