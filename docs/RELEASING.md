# 发布候选与复验 · Release verification

本页供维护者使用。使用者只需打开单文件 HTML 或解压后打开 `index.html`，详见[离线指南](../QUICKSTART.txt)。构建与发布是独立步骤，本仓库的脚本不会自动上传。

## 生成候选版 · Build locally

Use a clean checkout of the reviewed revision with Node.js 22.2.0 or newer. The ZIP writer uses [Node's CRC32 API](https://nodejs.org/api/zlib.html#zlibcrc32data-value). Review the version in `package.json` and `package-lock.json`, update release notes, and keep user materials out of the checkout. These commands run without installing npm packages.

```sh
git status --short
node --test
node tools/release.cjs
node tools/release.cjs --check dist
```

默认输出目录是 `dist`。已有文件时构建会停止。可指定新目录，例如 `node tools/release.cjs work/candidate-2`，然后运行 `node tools/release.cjs --check work/candidate-2`。复验会重新构建到内存，对照目录中的三个文件并拒绝多余项。不要把未完成的构建当成交付件。

| 交付件 | Contents |
| --- | --- |
| `JiaQile-<version>.html` | One offline page. CSS and each script have explicit CSP hashes. The MIT license and third-party notices appear in a comment at the end of the file. |
| `JiaQile-<version>-offline.zip` | Extract the whole archive. It contains the page, its local JS and CSS, a sample checklist, the quick start, and licenses. |
| `SHA256SUMS.txt` | SHA-256 of each download. Compare with a trusted copy of the manifest. The checksums alone cannot establish who published it. |

The [builder](../tools/release.cjs) reads an explicit list of UTF-8 files, normalizes line endings to LF and uses uncompressed ZIP entries with a constant date. The date in the ZIP has no bearing on application deadlines. The [release tests](../tests/release.test.cjs) compare builds, entries, content, checksums, license notices, script order and CSP hashes. To check an already downloaded pair, run `sha256sum --check SHA256SUMS.txt` in its folder on Linux. In PowerShell use `Get-FileHash -Path .\JiaQile-*.html,.\JiaQile-*.zip -Algorithm SHA256` and compare the two digests with the manifest.

## 依赖来源与浏览器 · Source and browser checks

先运行上面的 `node --test`，其中包括锁文件的公开来源、版本固定及完整性字段检查。下面的安装命令需要联网。请在独立开发副本中执行。`npm ci` 会重建本地 `node_modules`。不需登录、发布权限或真实申请材料。

```sh
npm ci --ignore-scripts
node tools/bundle.cjs --check
npx playwright install chromium firefox
node tools/browser-check.cjs --release dist --browsers chromium,firefox
```

On Linux runners that also need browser system packages, the workflow uses `npx playwright install --with-deps chromium firefox`. The [CI workflow](../.github/workflows/ci.yml) is configured for Linux with Node 22 and 24 and Windows with Node 24. The Linux Node 24 job runs the browser checks. CI uses read-only repository permissions and pins [checkout](https://github.com/actions/checkout/releases/tag/v7.0.1) and [setup-node](https://github.com/actions/setup-node/releases/tag/v7.2.0) to full commit IDs. It does not upload artifacts or publish a release. Record the actual run link and status when available.

- [依赖重建工具](../tools/bundle.cjs)核对五项版本、npm 官方包地址和锁文件中的 SHA-512 字段格式。实际包完整性由 `npm ci` 根据锁文件校验。工具按确定顺序链接模块，在隔离上下文中创建、复制并重读一页 PDF，再比对两份 `vendor` 文件，包括[第三方许可](../vendor/THIRD-PARTY-NOTICES.txt)。`--check` 不写入它们。
- When updating an embedded dependency, review upstream changes and license terms first. In a separate reversible checkout, update the exact manifest, lockfile, bundler pins and version banner together. Run `node tools/bundle.cjs` only to intentionally replace the two vendored files there. Review both diffs and recompute their SHA-256 values over LF-normalized UTF-8 before changing the expected hashes in the release builder. Repeat all checks.

## 下载复核和试用包 · Independent readers and pilot

进入项目根目录。将下方 `work/browser-xxxxxx` 替换为本次浏览器脚本新建的真实测试目录。仅用脚本生成的虚构文件。第一条命令需先安装上述 Playwright 和 Firefox。第二条可在独立 Python 环境中安装 `pypdf==6.21.4` 和 `pypdfium2==5.13.0` 后执行。它们均为开发工具。

```sh
node tools/open-in-reader.cjs work/browser-xxxxxx
python tools/verify-downloads.py work/browser-xxxxxx
node tools/pilot.cjs
```

The Firefox viewer writes a new `viewer-*/reader.json`. The Python verifier compares page order and rendered fixtures and writes `independent.json`. Both identify the input report by SHA-256. Record the folder and keep the original downloads with the report. The [pilot generator](../tools/pilot.cjs) writes a separate ZIP to `work/pilot`. Pass a new output directory if that file already exists. Use the [trial protocol](PILOT.md) and keep technical checks separate from actual participants' feedback.

## 自助试用和公开候选快照 · Self-service trial and release review

以下命令均在项目根目录执行。只运行本地构建和测试，不会创建 Git 提交、修改远端或发布。前四步不需要 npm 安装。使用空目录，已经生成的目录用 `--check`，另建目录可传入路径。独立复核脚本仅读取本轮合成材料并在试验目录写入结果。

```sh
node tools/trial.cjs
node tools/trial.cjs --check work/trial
node tools/prepare-preview.cjs
node tools/prepare-preview.cjs --check work/public-test
node tools/check-trial.cjs work/trial --browsers chromium,firefox
python tools/verify-trial.py work/trial-check-xxxxxx
```

倒数两条分别使用上文的浏览器环境、Python 独立阅读器环境。用本次运行输出的 `work/trial-check-...` 替换示例名。Windows 本机配置了对应浏览器后还可使用 `--browsers chrome,firefox,msedge,chromium,webkit`。检查 `report.json` 的状态和摘要，再比对 `independent.json`。CI 中跑 Chromium 和 Firefox，独立 Python 复核为单独的本地检查。

[试用构建](../tools/trial.cjs)直接使用单文件版，生成的试用页嵌入有限的合成答案。`trial/start.html` 是构建模板。只有解压包中的 `START.html` 是试用入口。`-pilot.zip` 用于另行安排的小组实验，不纳入默认公开资产。

[候选构建](../tools/prepare-preview.cjs)只读取列明的源文件，文本换行统一为 LF。`work/public-test` 中的 `-reviewed-source.zip` 供审阅和干净重建，`PRERELEASE.md` 是[版本说明草稿](PRERELEASE.md)，`REVIEW-SHA256.txt` 用于本地比对。仅 `assets` 内五项拟作为用户下载。任何一项发生变化都重新测试，在新目录中生成快照，保留旧版。新增源码文件须同步更新白名单。

### 维护者发布顺序

1. 在干净的工作区核对修订、许可、文件清单和 CI 状态。检查 Issues 模板和私密漏洞报告入口。不要上传测试证据、真实文档或工作目录。
2. 确认授权范围后推送经过审阅的源码。主分支和标签各自的 CI 均通过后，将 GitHub Pre-release 草稿指向同一修订，附上上述五项文件，比对哈希再发布。说明可预填待发布的附件地址。发布前，主分支的用户下载入口应继续指向已验证的版本。
3. 从未登录环境对新附件各下载一次，核对哈希、解压、源码重建和两轮试用。验收成功且有相应授权后，再同步中英文 README 和试用指南。检查 GitHub 渲染出的目标和文档提交 CI。保留旧标签与附件，修复使用新的版本号。参考 [GitHub 发布说明](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)。
4. **入口更新完成后**，打开实下载的单文件版，查看「分享空白清单」中的版本和工具地址。从该地址核对中英文首页及试用指南。逐一比较实际渲染的附件地址、标签与前一步已核验的下载记录，避免重复下载。不可让新说明要求的版本高于入口提供的版本。

## 放行清单 · Acceptance record

- [ ] 将初版正文另存为带修订码的标准建议名，包括浏览器自动加的 ` (1)`。首次打开应显示两码和正文，按 Esc 暂停生成与分享。另选正确的修订清单并逐页核对。若确认使用改写后的正文，再分享时必须使用正文对应的码。
- [ ] In a fresh tab, open the initial text under the revised list's suggested name. Check both codes, dismiss the dialog and verify that sharing stays paused. Retry the correct revision and confirm the page order. After the guide update, follow the app's handoff URL and compare the rendered links with the verified release URLs without downloading them again.

- [ ] 记录候选版本、修订号、工作区差异、系统、Node 和浏览器版本、两份文件的 SHA-256 与实测状态。区分本地测试、远端 CI、人工试用及未覆盖项。
- [ ] 同一清单在两队间切换，第一轮手动更改第一份名称，第二轮替换所有材料和统一前缀，只改第二份名称。检查所有名称、页序和内容，改名后沿用选件的提示应随重选减少。保留同前缀下的手动改名。
- [ ] 同名项在一组必交、一组选填时，确认弹窗、材料预览、分享预览和两份成品一致。练习时只把参赛声明改为可选，模拟成品应从 2+2 页变成 2+1 页。核对真实下载结果与共享页。
- [ ] 解压后和单文件版都用独立浏览器环境离线打开。甲仅分享清单，乙使用三份合成 PDF，跳过可选项。下载并打开两份结果，核对页序 01、02 和 02、03。清单不得含选件、路径或个人前缀。
- [ ] 在现有清单上导入重复行，改名前缀后仍须暂停生成和分享。取消重试不能解除错误。再用[修订样例](../examples/competition-revised.txt)核对两份清单码、顺序和必交变化，旧选件、命名及链接清零。浏览器脚本选用两页的在读证明，结果应为 5+3 页。内置单页模拟件是 4+2 页。
- [ ] 检查不同标签的同字节文件在明确确认前没有链接。正常共用项不应弹出警告。手动复制说明只含固定步骤、版本提醒、仓库地址、份数和可用清单码，脚本用测试替身覆盖成功及拒绝，不读写系统剪贴板。
- [ ] 把「证明【盖章】?」由选填改为必交，分享时需提示旧版无法导入。仅清单下载名增加版本提醒，正文保持原有标签。用圆括号时不加提醒。
- [ ] 核对过期历史练习的 9、1、6 页，缺直博推荐书时只能生成西财两份。检查改名、清空、改选、模式切换、混用模拟件、损坏文件及窄屏操作。
- [ ] Review traceable defects and remaining limits. Treat scripted runs and volunteer feedback as separate evidence. No real documents, private data, or machine-specific paths in public artifacts.
- [ ] 验证自助试用包里的两轮报名、变更、错版拦截和可选文字反馈。比对单文件与试用包中应用的 SHA-256。
- [ ] Present the reviewed artifacts, checksums and results to the owner. Only after explicit publication approval, tag the exact tested revision and attach the five assets to the matching prerelease. Keep earlier releases intact. If a defect is found, warn affected users, point to a previously verified version when available, then build and test a new version.
