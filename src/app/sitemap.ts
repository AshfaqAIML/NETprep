import { MetadataRoute } from 'next'

/**
 * /sitemap.xml — auto-generated sitemap for SEO.
 *
 * The application is a single-page experience with client-side view
 * routing, plus the server-rendered CBT entry routes added in Prompt 24
 * (/cbt and its examination pages). Deep attempt/result URLs are
 * candidate-private and deliberately NOT listed.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  const now = new Date()

  const cbtEntryPaths = [
    '/cbt',
    '/cbt/ugc-net',
    '/cbt/gate/cs',
    '/cbt/gate/da',
  ]

  return [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    ...cbtEntryPaths.map((path) => ({
      url: `${baseUrl}${path}`,
      lastModified: now,
      changeFrequency: 'daily' as const,
      priority: path === '/cbt' ? 0.9 : 0.8,
    })),
  ]
}
