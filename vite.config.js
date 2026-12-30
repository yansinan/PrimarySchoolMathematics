import path from "path";
import fs from "node:fs";
import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import {createHtmlPlugin} from "vite-plugin-html";
import {viteStaticCopy} from "vite-plugin-static-copy";

const srcPath = path.resolve(__dirname, 'src')
// GitHub Pages 输出目录（构建产物，不入库）
const docsDir = path.resolve(__dirname, 'docs')

/**
 * 构建前清空 docs/ 的旧产物。
 *
 * 为什么需要：viteStaticCopy 只「复制」不「删除」，每次构建的产物文件名带内容哈希，
 * 旧文件会一直留在 docs/assets 里 —— 仓库里已经堆了 1600+ 个历史 js（373MB）。
 * 线上只引用 index.html 指向的那一个哈希文件，其余全是垃圾。
 */
function cleanDocsOutDir() {
    return {
        name: 'psm-clean-docs-outdir',
        apply: 'build',
        closeBundle() {
            // closeBundle 在 viteStaticCopy 之后跑 → 会把刚复制进去的也删掉。
            // 所以改为在 buildStart（复制之前）清空。
        },
        buildStart() {
            try {
                fs.rmSync(docsDir, { recursive: true, force: true })
            } catch (err) {
                console.warn('[psm] 清理 docs 输出目录失败:', err.message)
            }
        },
    }
}

// .webmanifest 的 MIME 由静态服务器按扩展名给出时缺少 charset；
// 在 dev / preview 的静态服务之前显式设置，sirv 会保留已有 Content-Type。
function webmanifestContentType() {
    const apply = (req, res, next) => {
        if (req.url && req.url.split('?')[0].endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8')
        }
        next()
    }
    return {
        name: 'webmanifest-content-type',
        configureServer(server) {
            server.middlewares.use(apply)
        },
        configurePreviewServer(server) {
            server.middlewares.use(apply)
        },
    }
}


export default defineConfig({
    server: {
        port: 8080, // 指定开发服务器端口
        host:true, // 允许外部访问
        strictPort: true, // 如果端口被占用则直接退出，而不是尝试下一个可用端口
        // 同源反代到自建快照同步服务（indexDB-snapshot-sync）。
        // 走同源是为了 HttpOnly cookie 能用：浏览器只对设置它的 origin 发 cookie。
        // 家庭 compose 里用 SYNC_SERVER_URL=http://helix:4010 覆盖默认值。
        proxy: {
            '/sync': {
                // 目标地址：
                //   直连服务(http://IP:4010)  → 需要去掉 /sync 前缀
                //   经 nginx 域名(https://sync.z-core.cn) → 必须保留 /sync 前缀
                target: process.env.SYNC_SERVER_URL || 'http://127.0.0.1:4010',
                changeOrigin: true,
                secure: false,
                rewrite: process.env.SYNC_KEEP_PREFIX === '1'
                    ? undefined
                    : (p) => p.replace(/^\/sync/, ''),
            },
        },
    },
    watch:{
        usePolling: true, // 使用轮询方式监听文件变化
    },
    allowHosts: true, // 允许所有主机访问
    resolve: {
        alias: {
            '@/': `${srcPath}/`,
        }
    },
    plugins: [
        webmanifestContentType(),
        vue(),
        createHtmlPlugin({
            inject: {
                data: {
                    title: '小学数学口算题 | Primary School Mathematics'
                }
            }
        }),
        cleanDocsOutDir(),
        viteStaticCopy({
            silent: true,
            targets: [
                {
                    src: 'dist/*',
                    dest: path.resolve(__dirname, 'docs')
                }
            ]
        })
    ],
    base:'./',
    build: {
        chunkSizeWarningLimit: 1500,
    },
})
