import { resolveCitation } from './citation-metadata.mjs';

/**
 * Vite plugin that pre-processes markdown and MDX files:
 * Directly transforms LaTeX citation syntax \cite{...} into rich interactive
 * in-text citation badges [N] with on-hover tooltip popovers, and automatically
 * generates a numbered References & Citations section at the end of the article.
 */
export function viteReadingPreprocessor() {
  return {
    name: 'vite-reading-notes-preprocessor',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('.mdx') && !id.endsWith('.md')) {
        return null;
      }

      // Check if file contains \cite{...}
      if (!/\\cite\{([^}]+)\}/.test(code)) {
        return null;
      }

      const citationMap = new Map();
      const citationsList = [];

      // Transform in-text \cite{...}
      let transformed = code.replace(/\\cite\{([^}]+)\}/g, (_match, targets) => {
        const list = targets.split(',').map((t) => t.trim()).filter(Boolean);
        return list
          .map((rawTarget) => {
            let citeIndex;
            if (citationMap.has(rawTarget)) {
              citeIndex = citationMap.get(rawTarget);
            } else {
              citeIndex = citationsList.length + 1;
              citationMap.set(rawTarget, citeIndex);
              const meta = resolveCitation(rawTarget);
              citationsList.push({ index: citeIndex, ...meta });
            }

            const cite = citationsList[citeIndex - 1];
            const linkHtml = cite.url
              ? `<a href="${cite.url}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-[11px] font-mono text-neutral-900 dark:text-neutral-100 hover:underline">Open paper <span class="text-neutral-400">↗</span></a>`
              : `<span class="text-[11px] font-mono text-neutral-400">${cite.venue || 'Reference'}</span>`;

            return `<span class="citation-wrapper relative inline-block group"><a href="#ref-${citeIndex}" class="citation-badge font-mono text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 underline decoration-dotted decoration-neutral-400 underline-offset-2 px-1 py-0.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" data-ref="${citeIndex}">[${citeIndex}]</a><span class="citation-popup pointer-events-none opacity-0 group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-72 sm:w-80 p-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 shadow-xl text-xs leading-relaxed text-neutral-700 dark:text-neutral-300" role="tooltip"><span class="font-semibold text-neutral-900 dark:text-neutral-100 block mb-1 line-clamp-2">[${citeIndex}] ${cite.title}</span><span class="text-neutral-500 dark:text-neutral-400 block text-[11px] font-mono mb-2">${cite.authors}${cite.year ? ` (${cite.year})` : ''}</span>${linkHtml}</span></span>`;
          })
          .join(' ');
      });

      // Append References & Citations section at the end of the markdown content
      if (citationsList.length > 0) {
        const referencesSection = `

<section class="citations-section mt-12 pt-6 border-t border-neutral-200 dark:border-neutral-800" id="references-list">
  <h3 class="text-sm font-mono uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-4 font-semibold" id="references--citations">References & Citations</h3>
  <ol class="space-y-3 text-xs font-mono text-neutral-600 dark:text-neutral-400">
${citationsList
  .map(
    (cite) => `    <li id="ref-${cite.index}" class="citation-item flex items-start gap-2 p-2 rounded transition-colors">
      <span class="font-semibold text-neutral-900 dark:text-neutral-100 shrink-0">[${cite.index}]</span>
      <div class="space-y-0.5">
        <div class="font-medium text-neutral-800 dark:text-neutral-200">${cite.title}</div>
        <div class="text-neutral-500 dark:text-neutral-400">${cite.authors}${cite.year ? ` — ${cite.year}` : ''}</div>
        ${cite.url ? `<a href="${cite.url}" target="_blank" rel="noopener noreferrer" class="text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:underline inline-flex items-center gap-0.5 mt-0.5">${cite.venue || cite.url} ↗</a>` : `<span class="text-neutral-400">${cite.venue || ''}</span>`}
      </div>
    </li>`
  )
  .join('\n')}
  </ol>
</section>
`;
        transformed += referencesSection;
      }

      return {
        code: transformed,
        map: null,
      };
    },
  };
}
