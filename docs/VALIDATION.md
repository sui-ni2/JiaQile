# 本地验证 · 0.2.0-rc.1

以下是 2026-12-28（北京时间）在 Windows x64 10.0.26200 完成的发布前本地检查，全部使用虚构材料。线上运行请另见 [GitHub Actions](https://github.com/sui-ni2/JiaQile/actions/workflows/ci.yml)。本页不代表真人使用数据。

## 受测文件

| 文件 | SHA-256 |
| --- | --- |
| `JiaQile-0.2.0-rc.1.html` | `614d59c77a9c558d72cf6c9f0c3979a21eefd014227926c3b6dc648297d42d66` |
| `JiaQile-0.2.0-rc.1-offline.zip` | `2744379d382bee37595087a653e9e369dbf6184bb666d8e39cab9e462477b447` |
| `JiaQile-0.2.0-rc.1-pilot.zip`，独立试用材料 | `741828e7f172b70fa796bdff7e03d12cf22cfe55f71ace49da5d820ad6522e2c` |

复现步骤见[发布与复验](RELEASING.md)。原始浏览器 `report.json` 的 SHA-256 是 `adbc912315d44751ccea1292f5aa73c5f4e8aa3e19f6fe4aa39cca0fd4aee24b`。独立重读和阅读器报告均引用该值。复跑时间、浏览器内部请求数与个别 PDF 字节可能变化。

## 测试结果

- 起点为 11 个通过的测试。基线在浏览器中复现了默认清单与文档示例不一致。候选版在 Node.js 22.2.0 和 24.22.3 上各通过 39/39 项测试。两版分别重建并核对 173 个模块组成的依赖包、第三方声明及两份发行文件。Windows 解压后入口存在。
- Playwright 1.62.1 以独立上下文从本地文件打开单页和完整解压目录，逐轮保存真实下载。下表中每个单元格代表一轮。10 轮均未观测到应用发出的外部请求。

| 浏览器及版本 | 单文件 | 解压版 | 网络限制 |
| --- | --- | --- | --- |
| Chrome 159.0.8154.113 | 通过 | 通过 | 上下文离线 |
| Edge 159.0.4402.78 | 通过 | 通过 | 上下文离线 |
| Firefox 153.0（Playwright） | 通过 | 通过 | 上下文离线 |
| Chromium 151.0.7922.34（Playwright） | 通过 | 通过 | 上下文离线 |
| WebKit 26.5（Playwright） | 通过 | 通过 | 拦截 HTTP 和 HTTPS |

Edge 的内部资源请求单列。WebKit 的离线开关会阻止空白本地对照页，故对该引擎使用路由拦截。截图辅助样式与页面策略冲突，未保存 WebKit 截图。未放宽页面策略。没有断开操作系统网络、测试苹果 Safari、手机真机或其他操作系统。

| 场景 | 实测 |
| --- | --- |
| 制表与传递 | 10 次导入，其中 9 次跨浏览器。核对 93 字节的空白文本不夹带选件、文件名或前缀。逆序选择、跳过选填，成品为 01→02、02→03。选填、多页与逐份命名组合为 4+3 页。 |
| 历史练习 | 14 个不同的单页原件得到 9、1、6 页。启用直博且缺推荐书时仅西财两份可生成。页数只适用于本组合。 |
| 异常与恢复 | 错误编码、扩展名、空件、超限、损坏、表单、签名、重复、练习件回流、替换失败及恢复。改名、清空与切换后检查旧链接失效。取消 40 项批次，重试得到 8 份结果。 |
| 页面操作 | 键盘、拖放、长标题、窄屏编辑和下载。视口宽度为 320、375、390、640、768、865、1024、1365 像素。首页和生成后共 20 次选定 axe 检查未报告违规项。未做无障碍认证或完整的读屏器测试。 |
| 独立文件验证 | pypdf 6.21.4 与 pypdfium2 5.13.0 核验 110 份下载共 410 页，含跨轮重复和缓存复用。370 页与合成输入渲染像素一致，另 40 页检查模拟标记和可读性。Firefox 内置阅读器按内容去重，打开 9 份文档并检查 31 页。 |
| 独立试用包 | Chrome 单文件制表，Firefox 解压版接收。A、B 各执行初次和变更任务，8 份输出的 26 页均与合成输入在 Poppler 下渲染一致。属于脚本模拟，不能推断普通人的耗时、正确率或复用意愿。 |

## 自助包专项复验 · Self-service trial

新增 7 项回归覆盖试用清单、文件选择、模板约束、反馈字段和待发布文件。Node 22.2.0、24.22.3 各通过 46/46 项。两轮测试合计口径不同，原版的 39 项都包含在 46 项中。

在原版验证后追加独立试用入口，未修改原版 HTML 和 offline.zip。`JiaQile-0.2.0-rc.1-trial.zip` 的 SHA-256 为 `afc2c742d8ca13fe48fbe6bab70a4b089aa1d0f1b23f9b264fdc12e0f1649105`。本轮浏览器 `report.json` 的 SHA-256 为 `3dfd99b8dc56b38f163283e95d31bd40540eaae2effdda6b6bb4d92bf2579819`。

- 与上表相同的 5 种环境和网络限制。都从试用页打开同包应用，实际导入两次、选件和下载。初次为 3+3 页，改版后为 4+3 页。第一份内容变化，第二份保持相同。单件、错名、用旧成品验证新版均未通过，正确成品可反序核对。没有观察到应用发出的外部请求或脚本错误。
- 试用页在 320、375、1280 像素宽度检查无横向滚动。选择固定答案后，预览与下载的 5 份 UTF-8 文本一致。测试清空和未完成路径。未向任何平台提交信息。
- [独立检查](../tools/verify-trial.py)使用 pypdf 6.21.4、pypdfium2 5.13.0 重读 4 个虚构原件，逐一比对本轮 20 份下载的 65 页编号、顺序及渲染像素，均相符。不同环境重复使用同一组输入。反馈也是脚本选项，不能用于证明采用。

## 限制与下一次放行

只处理可信的普通 PDF。合成用例无法覆盖全部扫描件、大文件、损坏文档及内存压力。取消在处理步骤之间生效。隐含信息、签章和匿名版必须由提交人复核。详见[安全边界](../SECURITY.md)。

复验与回滚步骤见[放行清单](RELEASING.md)。自愿反馈与本地检查分开记录，详见[自助试用方案](PILOT.md)。

## English summary

The subsequent self-service trial passed 46 tests on each Node version, including the original 39. Two rounds in each of the five browser environments yielded twenty PDF downloads with 65 pages independently matched in order and pixels, plus five synthetic text notes matching the optional previews. No real feedback was submitted.

The Windows candidate passed 39 tests on each of Node 22.2.0 and 24.22.3. The table above lists the ten file-based browser runs across both formats. No app-originated external requests were observed. WebKit used HTTP(S) blocking because offline mode also blocked a blank local file. No WebKit screenshot, Safari, physical phone, other OS, full accessibility audit or remote CI result is claimed.

Independent readers checked 110 synthetic downloads across repeated runs, representing 410 pages with identical inputs cached. Of those, 370 pages matched input pixels and 40 were built-in practice pages. Firefox opened nine distinct documents covering 31 pages. A separate scripted handoff checked 26 pages after initial and revised instructions. Human usability, adoption and active maintenance require separate evidence. See the [reproduction guide](RELEASING.md).
