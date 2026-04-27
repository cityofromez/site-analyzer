'use client'

import { useState, FormEvent } from 'react'

interface Tracker {
  name: string
  detected: boolean
  id?: string
}

interface Result {
  url: string
  hostname: string
  cms: string
  frameworks: string[]
  tracking: Tracker[]
  seo: {
    title: string | null
    description: string | null
    h1: string | null
    canonical: string | null
    hasOpenGraph: boolean
  }
  screenshot: string | null
  performance: { score: number | null; lcp: string | null }
  isHttps: boolean
  htmlFetched: boolean
}

function scoreColor(score: number | null) {
  if (score === null) return 'text-slate-400'
  if (score >= 90) return 'text-green-600'
  if (score >= 50) return 'text-orange-500'
  return 'text-red-500'
}

function scoreBg(score: number | null) {
  if (score === null) return 'bg-slate-100 text-slate-400'
  if (score >= 90) return 'bg-green-50 text-green-700 border-green-200'
  if (score >= 50) return 'bg-orange-50 text-orange-700 border-orange-200'
  return 'bg-red-50 text-red-700 border-red-200'
}

function Check({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="text-green-500 font-bold">✓</span>
  ) : (
    <span className="text-slate-300">✗</span>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4">{title}</h2>
      {children}
    </div>
  )
}

export default function Home() {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function analyze(e: FormEvent) {
    e.preventDefault()
    if (!url.trim()) return
    setLoading(true)
    setResult(null)
    setError(null)

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Analysis failed')
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen">
      {/* Header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 py-6">
          <div className="flex items-center gap-3 mb-1">
            <span className="text-2xl">🔍</span>
            <h1 className="text-2xl font-bold tracking-tight">Site Analyzer</h1>
          </div>
          <p className="text-slate-500 text-sm ml-11">
            Enter any URL to instantly see its CMS, tech stack, tracking tools, SEO, and performance.
          </p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Input form */}
        <form onSubmit={analyze} className="flex gap-2 mb-8">
          <input
            type="text"
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="https://example.com"
            className="flex-1 border border-slate-300 rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-sm"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !url.trim()}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white px-6 py-3 rounded-lg text-sm font-semibold transition-colors shadow-sm whitespace-nowrap"
          >
            {loading ? 'Analyzing…' : 'Analyze'}
          </button>
        </form>

        {/* Loading state */}
        {loading && (
          <div className="text-center py-20 text-slate-400">
            <div className="inline-block w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-sm">Fetching site data, screenshot, and performance…</p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="space-y-4">
            {/* Site header */}
            <div className="flex items-center gap-3 mb-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://www.google.com/s2/favicons?domain=${result.hostname}&sz=32`}
                alt=""
                className="w-6 h-6 rounded"
              />
              <a
                href={result.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-600 hover:underline font-medium text-sm"
              >
                {result.hostname}
              </a>
              <span className={`text-xs px-2 py-0.5 rounded-full border ${result.isHttps ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-600 border-red-200'}`}>
                {result.isHttps ? '🔒 HTTPS' : '⚠️ HTTP'}
              </span>
              {!result.htmlFetched && (
                <span className="text-xs text-orange-600 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-full">
                  Site blocked HTML fetch — partial data
                </span>
              )}
            </div>

            {/* Screenshot */}
            {result.screenshot && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={result.screenshot}
                  alt={`Screenshot of ${result.hostname}`}
                  className="w-full object-cover object-top max-h-72"
                />
              </div>
            )}

            {/* Main grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Platform */}
              <Card title="Platform">
                <div className="space-y-3">
                  <div>
                    <p className="text-xs text-slate-400 mb-1">CMS / Builder</p>
                    <p className="font-semibold text-slate-800">{result.cms}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 mb-1">Frameworks & Libraries</p>
                    {result.frameworks.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {result.frameworks.map(f => (
                          <span key={f} className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-100 px-2 py-0.5 rounded-full">
                            {f}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-400">None detected</p>
                    )}
                  </div>
                </div>
              </Card>

              {/* Tracking */}
              <Card title="Tracking & Analytics">
                <div className="space-y-2">
                  {result.tracking.map(t => (
                    <div key={t.name} className="flex items-center justify-between text-sm">
                      <span className={t.detected ? 'text-slate-700' : 'text-slate-400'}>
                        {t.name}
                        {t.id && (
                          <span className="ml-1 text-xs text-slate-400 font-mono">{t.id}</span>
                        )}
                      </span>
                      <Check ok={t.detected} />
                    </div>
                  ))}
                </div>
              </Card>

              {/* SEO */}
              <Card title="SEO">
                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-400 mb-0.5">Title</p>
                    <p className="text-slate-700 leading-snug">{result.seo.title || <span className="text-slate-300">Not found</span>}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 mb-0.5">Description</p>
                    <p className="text-slate-600 leading-snug text-xs">{result.seo.description || <span className="text-slate-300">Not found</span>}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 mb-0.5">H1</p>
                    <p className="text-slate-700 leading-snug">{result.seo.h1 || <span className="text-slate-300">Not found</span>}</p>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                    <span className="text-slate-500">Open Graph</span>
                    <Check ok={result.seo.hasOpenGraph} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Canonical URL</span>
                    <Check ok={!!result.seo.canonical} />
                  </div>
                </div>
              </Card>
            </div>

            {/* Performance */}
            <Card title="Performance (Mobile — via Google PageSpeed)">
              <div className="flex items-center gap-6">
                <div className={`text-4xl font-bold ${scoreColor(result.performance.score)}`}>
                  {result.performance.score !== null ? result.performance.score : '—'}
                  {result.performance.score !== null && <span className="text-lg text-slate-300">/100</span>}
                </div>
                <div className="space-y-1">
                  {result.performance.score !== null && (
                    <span className={`text-xs px-2 py-1 rounded-full border font-medium ${scoreBg(result.performance.score)}`}>
                      {result.performance.score >= 90 ? 'Good' : result.performance.score >= 50 ? 'Needs improvement' : 'Poor'}
                    </span>
                  )}
                  {result.performance.lcp && (
                    <p className="text-xs text-slate-500">
                      Largest Contentful Paint: <span className="font-medium text-slate-700">{result.performance.lcp}</span>
                    </p>
                  )}
                  {result.performance.score === null && (
                    <p className="text-sm text-slate-400">Performance data unavailable</p>
                  )}
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Empty state */}
        {!loading && !result && !error && (
          <div className="text-center py-20 text-slate-400">
            <p className="text-4xl mb-3">🌐</p>
            <p className="text-sm">Enter any website URL above to get started</p>
          </div>
        )}
      </div>
    </main>
  )
}
