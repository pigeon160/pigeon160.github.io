import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import expressiveCode from 'astro-expressive-code';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
  rehypeCollectCleanHeadingMath,
  rehypeKatexPagefindIgnore,
} from './src/lib/markdown/math-plugins.mjs';

export default defineConfig({
  site: 'https://pigeon-blog-4es.pages.dev',
  output: 'static',
  vite: {
    plugins: [tailwindcss()],
  },
  integrations: [
    expressiveCode({
      themes: ['github-dark', 'github-light'],
      themeCssSelector: (theme) => `[data-theme='${theme.type}']`,
      defaultProps: {
        showLineNumbers: true,
      },
      styleOverrides: {
        borderRadius: '0.75rem',
        borderWidth: '1px',
        borderColor: 'var(--code-border)',
        codeBackground: 'var(--code-bg)',
        codeFontFamily: 'var(--font-mono)',
        codeFontSize: '0.84rem',
        codeLineHeight: '1.65',
        frames: {
          frameBoxShadowCssValue: 'none',
          editorActiveTabBackground: 'var(--code-bg)',
          editorTabBarBackground: 'var(--code-header-bg)',
          editorTabBarBorderBottomColor: 'var(--code-border)',
          terminalTitlebarBackground: 'var(--code-header-bg)',
          terminalTitlebarBorderBottomColor: 'var(--code-border)',
        },
      },
    }),
    mdx({ gfm: true }),
    react(),
  ],
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [
      rehypeCollectCleanHeadingMath,
      rehypeKatex,
      rehypeKatexPagefindIgnore,
    ],
  },
});
