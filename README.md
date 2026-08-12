# GitHub README 图片预览

一个油猴（Tampermonkey）脚本，在 GitHub 上查看 README、Issue、Wiki 等文档时，点击图片不再跳转到文件位置或新窗口打开，而是直接在当前页面弹出模态框预览，支持缩放、旋转、拖动等常用图片操作。

## 背景

在 GitHub 浏览项目时，README 中的图片、GIF 等资源通常被 `<a>` 标签包裹，点击后会跳转到 `githubusercontent.com` 的文件页面，或者在新标签页打开原始图片，打断阅读节奏。本脚本接管这些点击事件，改用内置模态框预览，体验更接近现代图床 / 文档站点。

## 功能特性

- **拦截跳转**：点击 README / Issue / 评论 / Wiki 中的图片时，阻止默认跳转行为，改为模态框打开
- **智能识别**：支持普通图片 URL、GitHub Camo 代理链接、`raw.githubusercontent.com`、IPFS 网关等多种图片资源
- **缩放**：滚轮缩放、按钮缩放、快捷键缩放（0.1× ~ 30×）
- **旋转**：左 / 右 90° 旋转
- **拖动平移**：按住鼠标拖动图片
- **双击切换**：双击图片在 1× ↔ 3× 之间切换
- **重置**：一键恢复到初始状态
- **快捷键**：完整的键盘操作支持
- **状态信息**：实时显示缩放比例、旋转角度、图片原始分辨率
- **小图标过滤**：自动跳过 32px 以下的头像、徽章等非内容图

## 安装

### 1. 安装 Tampermonkey

在浏览器扩展商店安装 Tampermonkey：

- [Chrome / Edge](https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
- [Firefox](https://addons.mozilla.org/firefox/addon/tampermonkey/)
- [Safari](https://apps.apple.com/app/tampermonkey/id1482490089)

### 2. 安装脚本

**方式一：通过 Greasy Fork 安装**（如果已发布）

**方式二：手动安装**

1. 点击仓库中的 `github-readme-image-preview.user.js` 文件
2. 点击右上角 **Raw** 按钮查看原始内容
3. Tampermonkey 会自动识别 `.user.js` 文件并弹出安装确认页
4. 点击 **安装** 即可

**方式三：复制粘贴**

1. 打开 Tampermonkey 管理面板 → 新建脚本
2. 复制 `github-readme-image-preview.user.js` 全部内容粘贴进去
3. 保存（`Ctrl + S`）

## 使用方法

打开任意 GitHub 项目的 README 页面，点击其中的图片即可弹出预览模态框。

### 鼠标操作

| 操作 | 功能 |
|------|------|
| 点击图片 | 打开预览模态框 |
| 滚轮 | 放大 / 缩小 |
| 按住拖动 | 平移图片 |
| 双击 | 切换 1× ↔ 3× 放大 |
| 点击背景 | 关闭模态框 |

### 工具栏按钮

| 按钮 | 功能 |
|------|------|
| ＋ | 放大 |
| － | 缩小 |
| ⟲ | 向左旋转 90° |
| ⟳ | 向右旋转 90° |
| 1× | 重置到初始状态 |
| ✕ | 关闭模态框 |

### 快捷键

| 按键 | 功能 |
|------|------|
| `Esc` | 关闭模态框 |
| `+` / `=` | 放大 |
| `-` | 缩小 |
| `0` | 重置 |
| `←` | 向左旋转 90° |
| `→` | 向右旋转 90° |

## 兼容性

- **匹配域名**：`github.com`、`gist.github.com`
- **生效区域**：所有 `.markdown-body` 容器内的图片（README、Issue、PR、评论、Wiki 等）
- **浏览器**：Chrome / Edge / Firefox / Safari（需对应版本的 Tampermonkey）

## 工作原理

脚本在 `document` 上注册捕获阶段的点击监听器，当点击事件的目标是 `<img>` 且位于 `.markdown-body` 容器内时：

1. 检查图片是否为可预览资源（通过 URL 扩展名、域名、`data-canonical-src` 属性综合判断）
2. 检查父级 `<a>` 标签的指向，判断是否为图片链接或图片放大模式
3. 命中拦截条件时调用 `preventDefault()` 和 `stopPropagation()` 阻止默认跳转
4. 弹出模态框加载图片原图

支持的图片资源识别规则：

- **扩展名匹配**：`.png` `.jpg` `.jpeg` `.gif` `.webp` `.bmp` `.svg` `.ico` `.avif`
- **域名匹配**：`camo.githubusercontent.com`、`raw.githubusercontent.com`、IPFS 网关
- **属性兜底**：`<img>` 的 `data-canonical-src` 属性（GitHub Camo 图片会携带原始图片地址）

## 许可证

MIT License
