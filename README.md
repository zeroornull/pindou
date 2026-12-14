# 拼豆图纸

拼豆图纸把一张图片转换成拼豆格子图。整个应用在浏览器里运行，没有后端服务器。

在线地址是 <https://zeroornull.github.io/pindou/>。每次推送到 `main` 分支，GitHub Actions 会重新构建并发布到 GitHub Pages。

## 功能

应用提供以下功能：

- 上传 JPG 或 PNG 图片，按横向格数生成图纸。行数按原图比例计算。
- 选择处理模式。**轮廓优先**保留色块边界，**卡通 (主色)** 取格子里的主色，**真实 (平均)** 取格子里的平均色。
- 一键去背景，或者在手动编辑里上色、擦除和区域擦除。
- 选择色号品牌和色数档位，排除不想用的颜色。品牌有 MARD、COCO、漫漫、盼盼和咪小窝，档位从 24 色到 291 色。
- 下载 PNG 图纸，可以同时导出 CSV。导出的 CSV 可以再导入。
- 用 AI 优化图片。页面把图片和提示词发给你在 **模型设置** 里填写的接口，再用返回的图片重新生成图纸。

上传记录、导出记录、意见反馈和模型设置都只存在当前浏览器的 localStorage 里。

## 本地运行

需要 Node.js 20.19 或 22.12 以上版本。在仓库根目录运行：

```sh
npm install
npm run dev
```

开发服务器地址是 <http://localhost:5173/>。端口 5173 被占用时，`npm run dev` 会报错退出，不会换端口。

运行测试和类型检查：

```sh
npm test
npm run typecheck
```

`npm test` 运行 `src/pattern.test.ts` 和 `src/model.test.ts`。前者测试图片转图纸和去背景。后者测试接口地址的拼接和模型回复里图片的解析。`npm run typecheck` 运行 `tsc --noEmit`。

构建并预览生产版本：

```sh
npm run build
npm run preview
```

构建产物在 `dist/`。资源路径以 `/pindou/` 开头，与 GitHub Pages 的项目地址一致。`npm run preview` 在 <http://localhost:4173/pindou/> 打开构建结果。

## 模型设置

AI 优化需要你自己的模型接口。点 **模型设置**，填写以下三项：

- **接口地址**，例如 `https://api.openai.com/v1`。地址不以 `/chat/completions` 结尾时，页面会自动补上。
- **API Key**。
- **模型名称**。这个模型需要能接收图片并返回图片。

请求按以下方式发送：

- 设置保存在当前浏览器 localStorage 的 `pingdou-model` 键里，API Key 也在其中。本仓库和 GitHub Pages 都收不到这些设置。
- 页面从浏览器直接向你填写的地址发送 POST 请求，请求头带 `Authorization: Bearer <API Key>`。中间没有代理服务器。
- 接口必须允许浏览器跨域请求 (CORS)。服务商不允许跨域时，浏览器会拦截请求。
- 在 GitHub Pages 上，接口地址必须以 `https://` 开头。浏览器会拦截 HTTPS 页面发出的 `http://` 请求。
- 模型返回图片链接时，图片所在的服务器也要允许跨域。否则页面读不到图片像素。
- 模型只返回文字时，页面显示这段文字，原图保持不变。

在公用电脑上用完后，清除这个网站的浏览器数据，删掉保存的 API Key。

## 参与贡献

见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可证

本项目使用 MIT 许可证。全文见 [LICENSE](LICENSE)。
