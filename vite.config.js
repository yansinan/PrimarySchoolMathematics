import path from "path";
import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import {createHtmlPlugin} from "vite-plugin-html";
import {viteStaticCopy} from "vite-plugin-static-copy";

const srcPath = path.resolve(__dirname, 'src')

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
