import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '@/styles/app.css'

export const metadata: Metadata = {
  title: 'BETROVERSE — Creative & Digital Agency Showcase',
  description:
    'Betroverse is a creative agency crafting brand identities, digital experiences, motion, and visual storytelling.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
        />
      </head>
      <body className="min-h-screen bg-[#fafafb] text-[#0a0b0d] antialiased">
        {children}
      </body>
    </html>
  )
}
