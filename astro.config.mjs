import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import mdx from '@astrojs/mdx';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { viteReadingPreprocessor } from './src/plugins/vite-preprocessor.mjs';
import { rehypeReadingEnhancements } from './src/plugins/rehype-reading-enhancements.mjs';
import { remarkAlgorithm } from './src/plugins/remark-algorithm.mjs';

/**
 * Minimal keyword-based syntax highlighter theme (specifically tuned for Python, Rust, and C++)
 * Keeps variables, identifiers, and structures in clean monochrome, highlighting ONLY keywords
 * with bold contrast, muted comments, and subtle strings.
 */
const minimalKeywordTheme = {
  name: 'minimal-keyword',
  type: 'dark',
  colors: {
    'editor.background': '#141414',
    'editor.foreground': '#d4d4d4',
  },
  tokenColors: [
    {
      name: 'Comments',
      scope: ['comment', 'punctuation.definition.comment'],
      settings: {
        foreground: '#737373',
        fontStyle: 'italic',
      },
    },
    {
      name: 'Keywords (Python, Rust, C++)',
      scope: [
        'keyword',
        'keyword.control',
        'keyword.operator.word',
        'keyword.operator.new',
        'keyword.other',
        'storage.type',
        'storage.modifier',
        'keyword.declaration',
      ],
      settings: {
        foreground: '#ffffff',
        fontStyle: 'bold',
      },
    },
    {
      name: 'Strings',
      scope: ['string', 'string.quoted', 'string.template'],
      settings: {
        foreground: '#a3a3a3',
      },
    },
    {
      name: 'Types in declarations',
      scope: ['entity.name.type', 'support.type'],
      settings: {
        foreground: '#e5e5e5',
        fontStyle: 'bold',
      },
    },
    {
      name: 'Default Identifiers & Functions (Monochrome neutral)',
      scope: [
        'variable',
        'variable.other',
        'variable.parameter',
        'entity.name.function',
        'support.function',
        'constant',
        'constant.numeric',
        'punctuation',
      ],
      settings: {
        foreground: '#d4d4d4',
      },
    },
  ],
};

// https://astro.build/config
export default defineConfig({
  site: 'https://Yash-Kumar-tech.github.io',
  base: '/',
  vite: {
    plugins: [viteReadingPreprocessor()],
  },
  integrations: [
    tailwind({
      applyBaseStyles: false,
    }),
    mdx({
      remarkPlugins: [remarkMath, remarkAlgorithm],
      rehypePlugins: [rehypeKatex, rehypeReadingEnhancements],
    }),
  ],
  markdown: {
    remarkPlugins: [remarkMath, remarkAlgorithm],
    rehypePlugins: [rehypeKatex, rehypeReadingEnhancements],
    shikiConfig: {
      theme: minimalKeywordTheme,
      wrap: true,
    },
  },
});
