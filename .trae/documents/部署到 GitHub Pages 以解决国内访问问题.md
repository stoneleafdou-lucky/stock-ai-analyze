**目标**：解决 Vercel 在国内被阻断导致无法访问的问题。
**策略**：将应用部署到 **GitHub Pages**。相比 Vercel，GitHub Pages 在国内的访问成功率更高，且完全免费。为了适配 GitHub Pages 的子目录结构，我们需要调整路由模式。

**具体步骤**：

1.  **切换路由模式**：
    *   修改 `src/App.tsx`，将 `BrowserRouter` 替换为 `HashRouter`。
    *   *原因*：GitHub Pages 不支持 SPA 的历史模式路由（刷新会报 404），且通常部署在子路径下。使用 Hash 模式（URL 带 `#`）兼容性最好，能保证在任何静态托管服务上都能正常运行。

2.  **调整构建配置**：
    *   修改 `vite.config.ts`，设置 `base: './'`。
    *   *原因*：确保资源文件（JS/CSS）使用相对路径引用，无论部署在域名的根目录还是子目录下都能正确加载。

3.  **配置自动部署**：
    *   创建 `.github/workflows/deploy.yml` 文件。
    *   *原因*：利用 GitHub Actions，在你每次提交代码时自动完成构建并发布到 GitHub Pages，无需手动操作。

4.  **执行发布**：
    *   提交代码并推送到远程仓库。
    *   完成后，你将获得一个新的访问地址（预计为：`https://stoneleafdou-lucky.github.io/stock-ai-analyze/`）。

我将立即执行以上操作。