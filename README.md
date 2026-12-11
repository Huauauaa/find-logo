# Find Logo

画几笔车标轮廓，在浏览器里找出对应的汽车品牌。当前内置 31 个常见品牌。

笔迹只存在于页面内存中，匹配在 Web Worker 里本地完成；没有后端，也不上传任何数据。

## 功能

- 鼠标、触摸或触控笔手绘；支持撤销（<kbd>⌘/Ctrl</kbd> + <kbd>Z</kbd>）与清空。
- 实时返回按形状距离排序的 Top-12 候选，结果卡展示真实品牌商标，点击卡片可复制品牌名。
- 内置按品牌地区分组的示例，点击即可载入带轻微抖动的模板作为演示。
- 适配桌面与窄屏；遵循 `prefers-reduced-motion`。

## 快速开始

需要 Node.js 20.19+ 或 22.12+（Vite 7 要求）。

```bash
npm install
npm run dev
```

打开终端输出的地址（默认 <http://127.0.0.1:5173/>）。

## 命令

| 命令 | 作用 |
| --- | --- |
| `npm run index` | 从 `src/data/logos.ts` 的线稿模板重新生成 `public/data/logo-fit.bin` |
| `npm run dev` | 生成索引后启动开发服务器 |
| `npm test` | 生成索引后运行单元测试（精确模板 + 5 组拟人扰动场景） |
| `npm run build` | 生成索引、TypeScript 类型检查、构建到 `dist/` |
| `npm run preview` | 本地预览构建产物 |

修改模板或匹配算法后，必须重新生成索引，并递增 `index.html` 中 `meta[name="find-logo-data"]` 的值，否则浏览器可能继续使用缓存的旧索引。

## 工作原理

1. **构建期**：`scripts/build-index.mjs` 将每个品牌的多笔线稿栅格化为 48×48 位图，提取双向倒角距离、笔画走向与封闭区域特征，打包成约 9 KB 的二进制索引。页面运行时只加载该索引，不读取模板坐标。
2. **运行期**：Worker 先对手绘笔迹做轻度平滑，再生成旋转与宽高比形变变体（按形变量分级惩罚），与索引逐一打分。打分以形状距离为主，辅以走向占比、封闭区域与 8×8 密度差。连续绘制时只处理最新一次请求。
3. **展示层**：结果卡中的商标图片来自 `public/logos/`，运行时只请求本地静态资源，不依赖 CDN。

## 目录结构

```text
src/
  data/logos.ts       品牌模板：id、中英文名、分类、线稿笔画、商标图片扩展名
  sketch/             栅格化、索引格式、匹配打分、Worker 与页面侧调度
  draw-pad.ts         手绘板输入与渲染
  main.ts             页面交互、结果渲染
  style.css           简约编辑式界面样式
scripts/build-index.mjs  构建期索引生成
tests/unit/           匹配准确率单元测试
public/
  data/logo-fit.bin   构建生成的二进制形状索引
  logos/              31 个品牌商标（SVG/PNG）
```

## 新增品牌

1. 在 `src/data/logos.ts` 追加一条模板，用 `line` / `path` / `ellipse` 等辅助函数描述简化线稿。若商标素材是 PNG，增加 `artExt: 'png'`。
2. 将对应商标图片按 `<id>-logo.svg`（或 `<id>-logo.png`）命名，放入 `public/logos/`。
3. 递增 `index.html` 中的 `meta[name="find-logo-data"]`，然后运行 `npm run index` 和 `npm test`。
4. 用示例按钮确认新品牌能被正确识别为 Top-1。

线稿越接近商标的主要轮廓（外框 + 关键内部线条），识别越稳定；过细的文字或装饰不必画入模板。

## 部署到 GitHub Pages

仓库已配置 GitHub Actions：向 `main` 推送时自动构建并发布 `dist/`。

首次使用需在仓库 **Settings → Pages → Build and deployment** 中将 Source 设为 **GitHub Actions**，之后无需手动操作。部署地址：<https://huauauaa.github.io/find-logo/>

构建使用相对资源路径（`base: './'`），因此也可部署在任意子路径下。`public/.nojekyll` 会随构建复制到 `dist/`，避免 Jekyll 处理静态资源。

## 准确率与局限

在 31 个品牌 × 10 组随机种子的拟人扰动评估中，Top-1 准确率约为：±6 单位抖动 94.5%，宽高比变化 35% 约 95%，抖动＋形变＋旋转＋稀疏采样 79.4%。实测单次匹配约 20 ms。

形状接近的商标（斯柯达／沃尔沃、保时捷／吉利、日产／MINI）容易混淆，但正确品牌通常仍在 Top-3 内。漏画关键笔画或只画局部会显著降低准确率，建议画出完整闭合轮廓和内部关键线条。

## 素材与许可

商标图片来自 [`vehiclespecs/brand-logos`](https://github.com/vehiclespecs/brand-logos)，商标权归各品牌所有。本项目仅用于本地演示与识别结果展示；公开商用前请自行确认授权，或替换为自有素材。
