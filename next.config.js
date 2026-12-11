/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack(config) {
    // La guía (docs/guia/**/*.md) se empaqueta como texto: ver src/lib/guia/files.ts
    config.module.rules.push({ test: /\.md$/, type: 'asset/source' })
    return config
  },
}

module.exports = nextConfig
