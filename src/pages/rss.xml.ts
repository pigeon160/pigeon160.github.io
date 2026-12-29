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

export const GET: APIRoute = async ({ site }) => {
  const origin = site ? site.toString().replace(/\/$/, '') : SITE.url;

  const [notes, study, writing] = await Promise.all([
    getCollection('notes', ({ data }) => !data.draft),
    getCollection('study', ({ data }) => !data.draft),
    getCollection('writing', ({ data }) => !data.draft),
  ]);

  const items = [
    ...notes.map((entry) => ({
      title: entry.data.title,
      description: entry.data.description,
      pubDate: entry.data.pubDate,
      link: `${origin}/notes/${entry.id}`,
      category: `notes / ${entry.data.category}`,
    })),
    ...study.map((entry) => ({
      title: `${entry.data.course} · ${entry.data.title}`,
      description: entry.data.description,
      pubDate: entry.data.pubDate,
      link: `${origin}/study/${entry.id}`,
      category: `study / ${entry.data.course}`,
    })),
    ...writing.map((entry) => ({
      title: entry.data.title,
      description: entry.data.description,
      pubDate: entry.data.pubDate,
      link: `${origin}/writing/${entry.id}`,
      category: `writing / ${entry.data.kind}`,
    })),
  ].sort((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf());

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet href="/rss-style.xsl" type="text/xsl"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(SITE.name)}</title>
    <description>${escapeXml(SITE.description)}</description>
    <link>${escapeXml(origin)}/</link>
    <language>${escapeXml(SITE.locale)}</language>
${items
  .map(
    (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <description>${escapeXml(item.description)}</description>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(item.link)}</guid>
      <category>${escapeXml(item.category)}</category>
      <pubDate>${item.pubDate.toUTCString()}</pubDate>
    </item>`
  )
  .join('\n')}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
