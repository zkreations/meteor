import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { defineCollection } from 'astro:content'

const icons = defineCollection({
  loader: glob({
    pattern: '*.json',
    base: new URL('../../icons', import.meta.url),
  }),
  schema: z.object({
    name: z.string().min(1),
    title: z.string().min(1),
    categories: z.array(z.string().min(1)).min(1),
    tags: z.array(z.string().min(1)).min(1),
    keywords: z.array(z.string().min(1)).min(1),
  }).strict(),
})

export const collections = { icons }
