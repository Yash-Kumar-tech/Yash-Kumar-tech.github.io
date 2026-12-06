import { visit } from 'unist-util-visit';
import { resolveCitation } from './citation-metadata.mjs';

/**
 * Rehype plugin for reading notes enhancements:
 * 1. Subsections for Note, Definition, Proposition, Theorem, Lemma, Corollary
 * 2. Citations (\cite{...} into in-text badges, hover cards, and end-of-page References)
 * 3. Minimal code block language indicators
 */
export function rehypeReadingEnhancements() {
  return (tree) => {
    const citationsList = [];
    const citationMap = new Map(); // target -> index (1-based)

    // Traverse all nodes (both HAST elements and MDX JSX elements)
    visit(tree, (node) => {
      // 1. Process <cite data-citation="..."> (both element and mdxJsx element)
      const isCite =
        (node.type === 'element' && node.tagName === 'cite') ||
        ((node.type === 'mdxJsxTextElement' || node.type === 'mdxJsxFlowElement') &&
          node.name === 'cite');

      if (isCite) {
        let rawTarget = null;
        if (node.tagName === 'cite') {
          rawTarget = node.properties?.dataCitation || node.properties?.['data-citation'];
        } else if (node.attributes) {
          const attr = node.attributes.find(
            (a) => a.name === 'data-citation' || a.name === 'citation' || a.name === 'target'
          );
          rawTarget = attr?.value;
        }

        if (rawTarget) {
          rawTarget = String(rawTarget).trim();
          let citeIndex;

          if (citationMap.has(rawTarget)) {
            citeIndex = citationMap.get(rawTarget);
          } else {
            citeIndex = citationsList.length + 1;
            citationMap.set(rawTarget, citeIndex);
            const meta = resolveCitation(rawTarget);
            citationsList.push({ index: citeIndex, ...meta });
          }

          const citation = citationsList[citeIndex - 1];

          // Transform node into in-text badge + hover tooltip
          node.type = 'element';
          node.tagName = 'span';
          delete node.name;
          delete node.attributes;
          delete node.data;
          node.properties = {
            className: ['citation-wrapper', 'relative', 'inline-block', 'group'],
          };
          node.children = [
            {
              type: 'element',
              tagName: 'a',
              properties: {
                href: `#ref-${citeIndex}`,
                className: [
                  'citation-badge',
                  'font-mono',
                  'text-xs',
                  'text-neutral-500',
                  'hover:text-neutral-900',
                  'dark:hover:text-neutral-100',
                  'underline',
                  'decoration-dotted',
                  'decoration-neutral-400',
                  'underline-offset-2',
                  'px-1',
                  'py-0.5',
                  'rounded',
                  'hover:bg-neutral-100',
                  'dark:hover:bg-neutral-800',
                  'transition-colors',
                ],
                title: `Citation [${citeIndex}]: ${citation.title}`,
                'data-ref': String(citeIndex),
              },
              children: [{ type: 'text', value: `[${citeIndex}]` }],
            },
            // Hover card popover
            {
              type: 'element',
              tagName: 'span',
              properties: {
                className: [
                  'citation-popup',
                  'pointer-events-none',
                  'opacity-0',
                  'group-hover:opacity-100',
                  'group-hover:pointer-events-auto',
                  'transition-all',
                  'duration-150',
                  'absolute',
                  'bottom-full',
                  'left-1/2',
                  '-translate-x-1/2',
                  'mb-2',
                  'z-50',
                  'w-72',
                  'sm:w-80',
                  'p-3',
                  'rounded-lg',
                  'border',
                  'border-neutral-200',
                  'dark:border-neutral-700',
                  'bg-white',
                  'dark:bg-neutral-900',
                  'shadow-xl',
                  'text-xs',
                  'leading-relaxed',
                  'text-neutral-700',
                  'dark:text-neutral-300',
                ],
                role: 'tooltip',
              },
              children: [
                {
                  type: 'element',
                  tagName: 'span',
                  properties: {
                    className: [
                      'font-semibold',
                      'text-neutral-900',
                      'dark:text-neutral-100',
                      'block',
                      'mb-1',
                      'line-clamp-2',
                    ],
                  },
                  children: [{ type: 'text', value: `[${citeIndex}] ${citation.title}` }],
                },
                {
                  type: 'element',
                  tagName: 'span',
                  properties: {
                    className: [
                      'text-neutral-500',
                      'dark:text-neutral-400',
                      'block',
                      'text-[11px]',
                      'font-mono',
                      'mb-2',
                    ],
                  },
                  children: [
                    {
                      type: 'text',
                      value: `${citation.authors}${citation.year ? ` (${citation.year})` : ''}`,
                    },
                  ],
                },
                citation.url
                  ? {
                      type: 'element',
                      tagName: 'a',
                      properties: {
                        href: citation.url,
                        target: '_blank',
                        rel: 'noopener noreferrer',
                        className: [
                          'inline-flex',
                          'items-center',
                          'gap-1',
                          'text-[11px]',
                          'font-mono',
                          'text-neutral-900',
                          'dark:text-neutral-100',
                          'hover:underline',
                        ],
                      },
                      children: [
                        { type: 'text', value: 'Open paper ' },
                        {
                          type: 'element',
                          tagName: 'span',
                          properties: { className: ['text-neutral-400'] },
                          children: [{ type: 'text', value: '↗' }],
                        },
                      ],
                    }
                  : {
                      type: 'element',
                      tagName: 'span',
                      properties: { className: ['text-[11px]', 'font-mono', 'text-neutral-400'] },
                      children: [{ type: 'text', value: citation.venue || 'Reference' }],
                    },
              ],
            },
          ];
        }
      }

      // 2. Process Paragraphs starting with **Note:**, **Definition ...**, **Proposition ...**
      if (node.type === 'element' && node.tagName === 'p' && node.children?.length > 0) {
        const firstChild = node.children[0];
        if (firstChild.type === 'element' && firstChild.tagName === 'strong') {
          const strongText = extractText(firstChild).trim();

          let calloutType = null;
          if (/^Note:?/i.test(strongText)) {
            calloutType = 'note';
          } else if (/^Definition/i.test(strongText)) {
            calloutType = 'definition';
          } else if (/^Proposition/i.test(strongText)) {
            calloutType = 'proposition';
          } else if (/^Theorem/i.test(strongText)) {
            calloutType = 'theorem';
          } else if (/^Lemma/i.test(strongText)) {
            calloutType = 'lemma';
          } else if (/^Corollary/i.test(strongText)) {
            calloutType = 'corollary';
          }

          if (calloutType) {
            const currentClasses = node.properties.className || [];
            node.properties.className = [
              ...currentClasses,
              'callout-box',
              `callout-${calloutType}`,
            ];
          }
        }
      }

      // 3. Process Code Blocks for language indicator
      if (node.type === 'element' && node.tagName === 'pre' && node.children?.length > 0) {
        const codeNode = node.children.find((c) => c.tagName === 'code');
        if (codeNode?.properties?.className) {
          const classes = Array.isArray(codeNode.properties.className)
            ? codeNode.properties.className
            : [String(codeNode.properties.className)];
          const langClass = classes.find((c) => c.startsWith('language-'));
          if (langClass) {
            const lang = langClass.replace('language-', '').toLowerCase();
            node.properties = node.properties || {};
            node.properties.dataLanguage = lang;
          }
        }
      }
    });

    // 3b. Replace ->, <-, and <-> with typographic arrows in prose text (skipping code & KaTeX)
    replaceArrowsInTree(tree);

    // 4. Append References section if citations were collected
    if (citationsList.length > 0) {
      const referencesSection = {
        type: 'element',
        tagName: 'section',
        properties: {
          className: [
            'citations-section',
            'mt-12',
            'pt-6',
            'border-t',
            'border-neutral-200',
            'dark:border-neutral-800',
          ],
          id: 'references-list',
        },
        children: [
          {
            type: 'element',
            tagName: 'h3',
            properties: {
              className: [
                'text-sm',
                'font-mono',
                'uppercase',
                'tracking-wider',
                'text-neutral-400',
                'dark:text-neutral-500',
                'mb-4',
                'font-semibold',
              ],
            },
            children: [{ type: 'text', value: 'References & Citations' }],
          },
          {
            type: 'element',
            tagName: 'ol',
            properties: {
              className: [
                'space-y-3',
                'text-xs',
                'font-mono',
                'text-neutral-600',
                'dark:text-neutral-400',
              ],
            },
            children: citationsList.map((cite) => ({
              type: 'element',
              tagName: 'li',
              properties: {
                id: `ref-${cite.index}`,
                className: [
                  'citation-item',
                  'flex',
                  'items-start',
                  'gap-2',
                  'p-2',
                  'rounded',
                  'transition-colors',
                ],
              },
              children: [
                {
                  type: 'element',
                  tagName: 'span',
                  properties: {
                    className: [
                      'font-semibold',
                      'text-neutral-900',
                      'dark:text-neutral-100',
                      'shrink-0',
                    ],
                  },
                  children: [{ type: 'text', value: `[${cite.index}]` }],
                },
                {
                  type: 'element',
                  tagName: 'div',
                  properties: { className: ['space-y-0.5'] },
                  children: [
                    {
                      type: 'element',
                      tagName: 'div',
                      properties: {
                        className: ['font-medium', 'text-neutral-800', 'dark:text-neutral-200'],
                      },
                      children: [{ type: 'text', value: cite.title }],
                    },
                    {
                      type: 'element',
                      tagName: 'div',
                      properties: { className: ['text-neutral-500', 'dark:text-neutral-400'] },
                      children: [
                        {
                          type: 'text',
                          value: `${cite.authors}${cite.year ? ` — ${cite.year}` : ''}`,
                        },
                      ],
                    },
                    cite.url
                      ? {
                          type: 'element',
                          tagName: 'a',
                          properties: {
                            href: cite.url,
                            target: '_blank',
                            rel: 'noopener noreferrer',
                            className: [
                              'text-neutral-600',
                              'hover:text-neutral-900',
                              'dark:text-neutral-400',
                              'dark:hover:text-neutral-100',
                              'hover:underline',
                              'inline-flex',
                              'items-center',
                              'gap-0.5',
                              'mt-0.5',
                            ],
                          },
                          children: [
                            { type: 'text', value: cite.venue || cite.url },
                            { type: 'text', value: ' ↗' },
                          ],
                        }
                      : {
                          type: 'element',
                          tagName: 'span',
                          properties: { className: ['text-neutral-400'] },
                          children: [{ type: 'text', value: cite.venue || '' }],
                        },
                  ],
                },
              ],
            })),
          },
        ],
      };

      tree.children.push(referencesSection);
    }
  };
}

function replaceArrowsInTree(node) {
  if (!node) return;
  if (node.type === 'element') {
    const tag = node.tagName;
    if (tag === 'pre' || tag === 'code' || tag === 'script' || tag === 'style') {
      return;
    }
    const classes = node.properties?.className;
    if (Array.isArray(classes) && classes.some((c) => String(c).includes('katex'))) {
      return;
    }
  }
  if (node.type === 'text' && typeof node.value === 'string') {
    if (node.value.includes('->') || node.value.includes('<-')) {
      node.value = node.value
        .replace(/<->/g, '↔')
        .replace(/->/g, '→')
        .replace(/<-/g, '←');
    }
    return;
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      replaceArrowsInTree(child);
    }
  }
}

function extractText(node) {
  if (!node) return '';
  if (node.type === 'text') return node.value || '';
  if (node.children) return node.children.map(extractText).join('');
  return '';
}
