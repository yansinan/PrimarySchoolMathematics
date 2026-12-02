/**
 * 清理工作区里的临时内容（不碰源码与 git 管理的文件）
 *
 * 用法：`node scripts/clean-workspace.mjs [--dry-run]`
 *
 * 为什么需要这个脚本：
 *  - `docs/` 是 GitHub Pages 构建产物，viteStaticCopy 只复制不删除，
 *    每次构建都往里追加一批带哈希的新文件（旧的不删）→ 仓库目录里能堆到 1600+ 个 js（373MB）；
 *  - `.cache/`（yarn）、`.npm/`、`.config/`、`.local/` 是机器级缓存与 shell 配置，可随时重建；
 *  - `node_modules/` 可用 `npm ci` 重建。
 *
 * 只删可重建的东西：源码、designDocs、.git 一律不动。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dryRun = process.argv.includes('--dry-run')

/** 可清理的目标：目录 → 说明 */
const TARGETS = [
  ['docs', 'GitHub Pages 构建产物（vite 构建时自动重建）'],
  ['dist', 'vite 构建产物'],
  ['build', '构建产物'],
  ['node_modules', '依赖（npm ci 可重建）'],
  ['.cache', 'yarn/npm 缓存'],
  ['.npm', 'npm 缓存'],
  ['.config', '机器级 shell 配置'],
  ['.local', '机器级用户数据'],
  ['playwright_modules_link', 'Playwright 软链目录（测试辅助）'],
]

/** 永远不能删的东西（安全网） */
const PROTECTED = new Set(['.git', 'src', 'test', 'designDocs', 'scripts', 'public', 'images', 'docs_'])

function humanSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB']
  let n = bytes
  let i = 0
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i += 1
  }
  return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

function dirSize(dir) {
  let total = 0
  const walk = (p) => {
    let st
    try { st = fs.lstatSync(p) } catch { return }
    if (st.isSymbolicLink()) return
    if (st.isDirectory()) {
      for (const name of fs.readdirSync(p)) walk(path.join(p, name))
    } else {
      total += st.size
    }
  }
  walk(dir)
  return total
}

let freed = 0
for (const [rel, note] of TARGETS) {
  if (PROTECTED.has(rel)) {
    console.log(`跳过受保护目录: ${rel}`)
    continue
  }
  const abs = path.join(root, rel)
  if (!fs.existsSync(abs)) continue
  const size = dirSize(abs)
  freed += size
  if (dryRun) {
    console.log(`[dry-run] 将删除 ${rel}  (${humanSize(size)})  — ${note}`)
  } else {
    fs.rmSync(abs, { recursive: true, force: true })
    console.log(`已删除 ${rel}  (${humanSize(size)})  — ${note}`)
  }
}

console.log(dryRun ? `\n预计释放 ${humanSize(freed)}` : `\n共释放 ${humanSize(freed)}`)
console.log('重建方式：npm ci && npm run build:github')
