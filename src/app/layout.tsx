import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google'
import '@/styles/app.css'

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
})

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'BETROVERSE — Creative & Digital Agency Showcase',
  description:
    'Betroverse is a creative agency crafting brand identities, digital experiences, motion, and visual storytelling.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetBrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#fafafb] text-[#0a0b0d] antialiased">
        {children}
      </body>
    </html>
  )
}
