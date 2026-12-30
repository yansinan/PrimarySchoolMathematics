import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

function pngInfo(rel) {
  const buf = fs.readFileSync(path.join(root, rel))
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  expect(buf.subarray(0, 8).equals(signature)).toBe(true)
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colorType: buf[25],
    bytes: buf.length,
  }
}

describe('PWA 静态资源', () => {
  it('index.html 含 iOS standalone 与图标声明', () => {
    const html = read('index.html')
    const tags = [
      '<meta name="apple-mobile-web-app-capable" content="yes" />',
      '<meta name="mobile-web-app-capable" content="yes" />',
      '<meta name="apple-mobile-web-app-status-bar-style" content="default" />',
      '<meta name="apple-mobile-web-app-title" content="小学口算" />',
      '<link rel="manifest" href="./manifest.webmanifest" />',
      '<link rel="apple-touch-icon" sizes="180x180" href="./icons/icon-180.png" />',
      '<link rel="icon" type="image/svg+xml" href="./icons/icon.svg" />',
    ]
    for (const tag of tags) {
      expect(html).toContain(tag)
    }
  })

  it('manifest 使用相对路径且为 standalone', () => {
    const manifest = JSON.parse(read('public/manifest.webmanifest'))
    expect(manifest.name).toContain('小学数学口算题')
    expect(manifest.short_name).toBeTruthy()
    expect(manifest.lang).toBe('zh-CN')
    expect(manifest.start_url).toBe('./')
    expect(manifest.scope).toBe('./')
    expect(manifest.display).toBe('standalone')
    expect(manifest.background_color).toMatch(/^#[0-9A-Fa-f]{6}$/)
    expect(manifest.theme_color).toMatch(/^#[0-9A-Fa-f]{6}$/)

    const sizes = manifest.icons.map((icon) => icon.sizes)
    expect(sizes).toEqual(['192x192', '512x512'])
    for (const icon of manifest.icons) {
      expect(icon.src.startsWith('./icons/')).toBe(true)
      expect(icon.type).toBe('image/png')
      expect(fs.existsSync(path.join(root, 'public', icon.src))).toBe(true)
    }
    expect(manifest.icons[1].purpose).toContain('maskable')
  })

  it('图标为不透明 PNG 且尺寸正确', () => {
    const expected = {
      'public/icons/icon-180.png': 180,
      'public/icons/icon-192.png': 192,
      'public/icons/icon-512.png': 512,
    }
    for (const [rel, size] of Object.entries(expected)) {
      const info = pngInfo(rel)
      expect(info.width).toBe(size)
      expect(info.height).toBe(size)
      expect(info.bitDepth).toBe(8)
      expect(info.colorType).toBe(2) // RGB，无 alpha，背景不透明
      expect(info.bytes).toBeGreaterThan(500)
    }
    expect(fs.existsSync(path.join(root, 'public/icons/icon.svg'))).toBe(true)
  })
})
