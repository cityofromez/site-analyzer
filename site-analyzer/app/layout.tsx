import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Site Analyzer',
  description: 'Instantly analyze any website — CMS, tech stack, tracking tools, SEO, and performance.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  )
}
