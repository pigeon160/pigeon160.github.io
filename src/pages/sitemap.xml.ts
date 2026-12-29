import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '@/config/site';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatLastmod(date: Date): string {
  return date.toISOString().slice(0, 10);
}

interface SitemapEntry {
  loc: string;
  lastmod?: string;
}

export const GET: APIRoute = async ({ site }) => {
  const origin = site ? site.toString().replace(/\/$/, '') : SITE.url;

  const [notes, study, writing, projects, labs] = await Promise.all([
    getCollection('notes', ({ data }) => !data.draft),
    getCollection('study', ({ data }) => !data.draft),
    getCollection('writing', ({ data }) => !data.draft),
    getCollection('projects', ({ data }) => !data.draft),
    getCollection('lab', ({ data }) => !data.draft),
  ]);

  const staticRoutes: SitemapEntry[] = [
    { loc: `${origin}/` },
    { loc: `${origin}/notes` },
    { loc: `${origin}/study` },
    { loc: `${origin}/writing` },
    { loc: `${origin}/writing/three-topics` },
    { loc: `${origin}/garden` },
    { loc: `${origin}/projects` },
    { loc: `${origin}/lab` },
    { loc: `${origin}/icpc-trd` },
    { loc: `${origin}/friends` },
  ];

  const dynamicRoutes: SitemapEntry[] = [
    ...notes.map((entry) => ({
      loc: `${origin}/notes/${entry.id}`,
      lastmod: formatLastmod(entry.data.updatedDate ?? entry.data.pubDate),
    })),
    ...study.map((entry) => ({
      loc: `${origin}/study/${entry.id}`,
      lastmod: formatLastmod(entry.data.updatedDate ?? entry.data.pubDate),
    })),
    ...writing.map((entry) => ({
      loc: `${origin}/writing/${entry.id}`,
      lastmod: formatLastmod(entry.data.pubDate),
    })),
    ...projects.map((entry) => ({
      loc: `${origin}/projects/${entry.id}`,
      lastmod: formatLastmod(entry.data.pubDate),
    })),
    ...labs.map((entry) => ({
      loc: `${origin}/lab/${entry.id}`,
      lastmod: formatLastmod(entry.data.pubDate),
    })),
  ];

  const entries = [...staticRoutes, ...dynamicRoutes];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (item) => `  <url>
    <loc>${escapeXml(item.loc)}</loc>${item.lastmod ? `\n    <lastmod>${item.lastmod}</lastmod>` : ''}
  </url>`
  )
  .join('\n')}
</urlset>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
