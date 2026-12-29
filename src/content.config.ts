import { defineCollection, reference } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

const notes = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/notes' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    category: z.enum(['tech', 'paper', 'algorithm']),
    math: z.boolean().optional().default(false),
    draft: z.boolean().optional().default(false),
  }),
});

const writing = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/writing' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    kind: z.enum(['essay', 'fiction', 'worldbuilding']),
    series: z.string().optional(),
    order: z.number().optional(),
    relatedLore: z.array(reference('writing')).optional(),
    author: z.string().optional(),
    topics: z.array(z.string()).length(3).optional(),
    draft: z.boolean().optional().default(false),
  }),
});

const garden = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/garden' }),
  schema: z.object({
    title: z.string().optional(),
    pubDate: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    mood: z.string().optional(),
    draft: z.boolean().optional().default(false),
  }),
});

const media = defineCollection({
  loader: file('./src/content/media.json'),
  schema: z.object({
    id: z.string(),
    title: z.string(),
    type: z.enum(['book', 'anime', 'film', 'game']),
    status: z.enum(['watching', 'completed', 'recommended']),
    rating: z.number().int().min(1).max(5),
    date: z.string(),
    note: z.string(),
    cover: z.string().optional(),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    stack: z.array(z.string()),
    featured: z.boolean().optional().default(false),
    repoUrl: z.url().optional(),
    demoUrl: z.url().optional(),
    pubDate: z.coerce.date(),
    cover: z.string().optional(),
    draft: z.boolean().optional().default(false),
  }),
});

const lab = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/lab' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    kind: z.enum(['puzzle', 'explorable']),
    difficulty: z.number().int().min(1).max(5),
    storageKey: z.string(),
    relatedNote: reference('notes').optional(),
    pubDate: z.coerce.date(),
    draft: z.boolean().optional().default(false),
  }),
});

const study = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/study' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    course: z.string(),
    term: z.string().optional(),
    chapter: z.number().optional(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    math: z.boolean().optional().default(true),
    draft: z.boolean().optional().default(false),
  }),
});

const friends = defineCollection({
  loader: file('./src/content/friends.json'),
  schema: z.object({
    id: z.string(),
    name: z.string(),
    url: z.url(),
    description: z.string(),
    avatar: z.url().optional(),
    tags: z.array(z.string()).default([]),
    rss: z.url().optional(),
  }),
});

export const collections = {
  notes,
  study,
  writing,
  garden,
  media,
  projects,
  lab,
  friends,
};
