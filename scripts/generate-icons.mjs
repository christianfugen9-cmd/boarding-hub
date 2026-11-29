// Generates PWA PNG icons from the original Boarding Hub SVG mark.
// Usage: npm run icons
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

const house = (scale = 1) => {
  const t = (64 - 64 * scale) / 2
  return `<g transform="translate(${t} ${t}) scale(${scale})">
    <path d="M13 31 32 15l19 16" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M19 27v20a3 3 0 0 0 3 3h20a3 3 0 0 0 3-3V27" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M27 50V40a5 5 0 0 1 10 0v10z" fill="#10B981" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
  </g>`
}
const svg = ({ rx = 16, scale = 1 }) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <rect width="64" height="64" rx="${rx}" fill="#047857"/>${house(scale)}</svg>`)

mkdirSync('public', { recursive: true })
const jobs = [
  ['public/pwa-192x192.png', 192, { rx: 14, scale: 0.95 }],
  ['public/pwa-512x512.png', 512, { rx: 14, scale: 0.95 }],
  // Maskable: full-bleed background, artwork inside the 80% safe zone.
  ['public/maskable-512x512.png', 512, { rx: 0, scale: 0.72 }],
  // iOS applies its own rounding — use a square, full-bleed icon.
  ['public/apple-touch-icon.png', 180, { rx: 0, scale: 0.82 }],
]
for (const [file, size, opts] of jobs) {
  await sharp(svg(opts), { density: 600 }).resize(size, size).png().toFile(file)
  console.log('✓', file)
}
