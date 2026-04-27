import { NextRequest, NextResponse } from 'next/server'

export const maxDuration = 30

function normalizeUrl(url: string): string {
  const trimmed = url.trim()
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    return `https://${trimmed}`
  }
  return trimmed
}

function detectCMS(html: string): string {
  if (/\/wp-content\/|\/wp-includes\/|wp-json|generator[^>]*WordPress/i.test(html)) return 'WordPress'
  if (/cdn\.shopify\.com|Shopify\.theme|myshopify\.com/i.test(html)) return 'Shopify'
  if (/wixstatic\.com/i.test(html)) return 'Wix'
  if (/squarespace\.com|generator[^>]*Squarespace/i.test(html)) return 'Squarespace'
  if (/assets\.website-files\.com|webflow\.io/i.test(html)) return 'Webflow'
  if (/framerusercontent\.com/i.test(html)) return 'Framer'
  if (/generator[^>]*Ghost/i.test(html)) return 'Ghost'
  if (/generator[^>]*Joomla/i.test(html)) return 'Joomla'
  if (/Drupal\.settings|\/sites\/default\/files\//i.test(html)) return 'Drupal'
  if (/cdn\.bigcommerce\.com/i.test(html)) return 'BigCommerce'
  if (/\.myftpupload\.com|flywheel/i.test(html)) return 'WordPress (Flywheel)'
  return 'Unknown / Custom'
}

function detectFrameworks(html: string): string[] {
  const found: string[] = []
  if (/__NEXT_DATA__|_next\/static/i.test(html)) found.push('Next.js')
  else if (/data-reactroot|react\.development\.js/i.test(html)) found.push('React')
  if (/__NUXT__|_nuxt\//i.test(html)) found.push('Nuxt.js')
  if (/___gatsby/i.test(html)) found.push('Gatsby')
  if (/__vue_app__|vue\.min\.js/i.test(html)) found.push('Vue')
  if (/ng-version/i.test(html)) found.push('Angular')
  if (/jquery\.min\.js|jquery\.js|jquery-[0-9]/i.test(html)) found.push('jQuery')
  if (/bootstrap\.min\.css|bootstrap\.css|bootstrap\.bundle/i.test(html)) found.push('Bootstrap')
  if (/tailwindcss/i.test(html)) found.push('Tailwind CSS')
  return found
}

interface Tracker {
  name: string
  detected: boolean
  id?: string
}

function detectTracking(html: string): Tracker[] {
  const ga4Match = html.match(/gtag\/js\?id=(G-[A-Z0-9]+)/i)
  const gtmMatch = html.match(/(GTM-[A-Z0-9]+)/i)
  const uaDetected = /analytics\.js|ga\('create'|ga\("create"/i.test(html) && !ga4Match

  return [
    { name: 'Google Analytics (GA4)', detected: !!ga4Match, id: ga4Match?.[1] },
    { name: 'Google Tag Manager', detected: !!gtmMatch, id: gtmMatch?.[1] },
    { name: 'Google Analytics (UA)', detected: uaDetected },
    { name: 'Facebook Pixel', detected: /fbevents\.js|connect\.facebook\.net/i.test(html) },
    { name: 'Hotjar', detected: /hotjar\.com/i.test(html) },
    { name: 'Microsoft Clarity', detected: /clarity\.ms/i.test(html) },
    { name: 'Intercom', detected: /intercom\.io/i.test(html) },
    { name: 'Segment', detected: /segment\.com\/analytics\.js|cdn\.segment\.com/i.test(html) },
    { name: 'Mixpanel', detected: /mxpnl\.com|mixpanel\.com/i.test(html) },
  ]
}

function extractSEO(html: string) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i) ||
    html.match(/<meta[^>]+content=["']([^"']*)[^>]+name=["']description["']/i)
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
  const canonicalMatch =
    html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']*)/i) ||
    html.match(/<link[^>]+href=["']([^"']*)[^>]+rel=["']canonical["']/i)
  const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)/i)
  const ogImage = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)/i)

  return {
    title: titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : null,
    description: descMatch ? descMatch[1].trim().slice(0, 160) : null,
    h1: h1Match ? h1Match[1].replace(/<[^>]+>/g, '').trim().slice(0, 100) : null,
    canonical: canonicalMatch ? canonicalMatch[1] : null,
    hasOpenGraph: !!(ogTitle || ogImage),
  }
}

export async function POST(req: NextRequest) {
  try {
    const { url } = await req.json()
    if (!url) return NextResponse.json({ error: 'URL is required' }, { status: 400 })

    const normalizedUrl = normalizeUrl(url)
    let hostname: string
    try {
      hostname = new URL(normalizedUrl).hostname
    } catch {
      return NextResponse.json({ error: 'Invalid URL' }, { status: 400 })
    }

    const [htmlResult, microlinkResult, pageSpeedResult] = await Promise.allSettled([
      fetch(normalizedUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(8000),
      }),
      fetch(
        `https://api.microlink.io/?url=${encodeURIComponent(normalizedUrl)}&screenshot=true&meta=false`,
        { signal: AbortSignal.timeout(12000) }
      ),
      fetch(
        `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(normalizedUrl)}&strategy=mobile&category=performance`,
        { signal: AbortSignal.timeout(20000) }
      ),
    ])

    let html = ''
    let isHttps = normalizedUrl.startsWith('https://')
    let htmlFetched = false

    if (htmlResult.status === 'fulfilled' && htmlResult.value.ok) {
      html = await htmlResult.value.text()
      isHttps = htmlResult.value.url.startsWith('https://')
      htmlFetched = true
    }

    let screenshot: string | null = null
    if (microlinkResult.status === 'fulfilled' && microlinkResult.value.ok) {
      const data = await microlinkResult.value.json()
      screenshot = data?.data?.screenshot?.url ?? null
    }

    let performance: { score: number | null; lcp: string | null } = { score: null, lcp: null }
    if (pageSpeedResult.status === 'fulfilled' && pageSpeedResult.value.ok) {
      const data = await pageSpeedResult.value.json()
      const score = data?.lighthouseResult?.categories?.performance?.score
      const lcp = data?.lighthouseResult?.audits?.['largest-contentful-paint']?.displayValue
      performance = {
        score: score != null ? Math.round(score * 100) : null,
        lcp: lcp ?? null,
      }
    }

    return NextResponse.json({
      url: normalizedUrl,
      hostname,
      cms: detectCMS(html),
      frameworks: detectFrameworks(html),
      tracking: detectTracking(html),
      seo: extractSEO(html),
      screenshot,
      performance,
      isHttps,
      htmlFetched,
    })
  } catch {
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 })
  }
}
