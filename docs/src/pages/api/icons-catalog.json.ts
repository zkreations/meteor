import { extractSvgBody, getSvgByteSize, readNormalizedIconSvg } from '@shared/workspaceIcons'
import { getCollection } from 'astro:content'

export interface CatalogIconEntry {
  name: string
  title: string
  categories: string[]
  tags: string[]
  keywords: string[]
  bytes: number
  body: string
  svg: string
}

export interface IconsCatalogResponse {
  total: number
  viewBox: string
  icons: CatalogIconEntry[]
}

export async function GET(): Promise<Response> {
  const entries = await getCollection('icons')
  const sortedEntries = [...entries].sort((a, b) => a.data.name.localeCompare(b.data.name))

  const icons: CatalogIconEntry[] = sortedEntries.map((entry) => {
    const { name, title, categories, tags, keywords } = entry.data
    const svg = readNormalizedIconSvg(name)
    const body = extractSvgBody(svg)
    const bytes = getSvgByteSize(svg)

    return {
      name,
      title,
      categories,
      tags,
      keywords,
      bytes,
      body,
      svg,
    }
  })

  const payload: IconsCatalogResponse = {
    total: icons.length,
    viewBox: '0 0 24 24',
    icons,
  }

  return new Response(JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  })
}
