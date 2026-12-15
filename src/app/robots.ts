import type { MetadataRoute } from 'next'
import { profile } from '@/data/resume'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${profile.siteUrl}/sitemap.xml`,
  }
}

// built once at build time (needed for the static Cloudflare copy)
export const dynamic = 'force-static'
