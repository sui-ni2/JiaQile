# 参与交齐了 · Contributing

欢迎用中文或英文反馈。请先读[行为准则](CODE_OF_CONDUCT.md)和[隐私与安全](SECURITY.md)。只使用虚构材料。真实姓名、证件、学校系统截图、邮件、路径和私有文档都不应进入仓库或讨论。

## 不会写代码也能帮忙

你可以独自体验，随时停止。试用包里打开 `START.html` 即可用虚构文件完成一次报名和补交。反馈可选，复制或保存只发生在本机。若选择在 Issues 留言，账号和文字会公开。不要附文件或截图。请说明是练习、实际使用还是自动化测试。

You can try the optional trial kit without an invitation. Feedback is voluntary. GitHub comments reveal your account and text. Share only a non-identifying note. Distinguish practice from actual use and automation.

- 写一份遇到的公开要求，附公开出处、年份、适用范围和失效日期。用虚构名称重新编写最小清单。说明哪些项目必交、哪些文件能共用，哪些只是在不同组里同名。
- 用内置模拟件试跑，告诉我们第一次在哪个按钮停住。反馈时提供浏览器及版本、单文件或解压版、复现步骤、预期与实际顺序。无需附 PDF。
- 核对一条过期规则，说明原文的明确要求和仍需人工判断的部分。不要把已过期清单推荐给当前申请者。

### 一次小贡献可以只改一项要求

对照[报名清单](examples/competition.txt)和[补件清单](examples/competition-revised.txt)。在自己的副本里改一项要求，例如把「安全承诺」设为可选。用同一页面打开两份，核对变化提示，再点「用模拟文件试跑」。写下预期和实际情况，比如哪些页应当消失、哪些共用页应保留。愿意提交时可用[清单与场景模板](.github/ISSUE_TEMPLATE/checklist.md)。只放虚构标签和文本，清单码也不必提供。

若贡献代码，参考[成对清单的断言](tests/checklist.test.cjs)，先覆盖变更前后、缺件阻断和共用页顺序。维护者会核对适用范围、来源、许可和测试，决定是否收录到源码或离线示例。发行文件需要列入白名单。

## 开发与审阅

1. 在自己的分支保留原有修改。先读 [AGENTS.md](AGENTS.md)、[架构与格式](docs/ARCHITECTURE.md) 和相关测试。使用 Node.js 22.2 或更高版本。普通用户无需这些开发工具。
2. 先运行 `node --test`。用一份最小合成案例展示错误，再做小范围修改。逻辑测试与生成文件的页序核验都要保留。避免无关格式化和未经讨论的运行依赖。
3. 跑受影响的 `node --check`、完整 `node --test` 和 `git diff --check`。涉及可见交互、生成或打包的变更，请按[复验指南](docs/RELEASING.md)在真实浏览器中核对两种发行格式。新贡献者可如实列出缺少的环境，由维护者在合并前补测。
4. 提交 PR 时说明受影响的用户、复现方法、变化、验证结果与遗漏。同步两份 README 或解释为何无须更新。第三方内容须提供明确来源和兼容许可。贡献按本项目 [MIT 许可](LICENSE)提供。
5. 审阅优先看错误成品、隐私、原件保护、离线启动和兼容性。不要上传测试目录、真实数据、第三方压缩包或未经审查的生成代码。维护者会根据实际问题决定发布节奏。

## English

Chinese and English reports are welcome. Read the [code of conduct](CODE_OF_CONDUCT.md) and [privacy policy](SECURITY.md). Use fictional inputs only. Keep real names, IDs, paths, screenshots, private correspondence and application documents out of issues and pull requests.

Good first contributions include a clearer error message, a small regression test with synthetic pages, a translation fix, or a blank checklist based on a public notice. Give the source, applicable year, limits and expiration. Mark required, optional, shared and version-specific items explicitly. Distinguish source facts from your interpretation.

Compare the [initial list](examples/competition.txt) with the [revision](examples/competition-revised.txt). Change one requirement locally, for example by making the safety pledge optional. Open both in the same tab and try the sample inputs. Which pages should disappear and which shared pages should stay? The [checklist template](.github/ISSUE_TEMPLATE/checklist.md) accepts a fictional text example. Omit personal details and codes. For a code contribution, start with the [paired checklist assertions](tests/checklist.test.cjs) and review the release allowlists.

Preserve local work and start on a topic branch. With Node.js 22.2 or newer, run `node --test` before editing. Demonstrate the issue, make a focused change, then run `node --check` on changed scripts, `node --test` and `git diff --check`. Follow [release verification](docs/RELEASING.md) for UI, file-handling and packaging changes. Keep the app functional from local files, with no analytics, sign-in or remote dependencies.

Describe the user impact, expected and actual behavior, verification and missing environments in your PR. Keep both READMEs consistent. Do not submit generated archives or personal test artifacts. Provide sources and compatible licenses for third-party content. Contributions are made under the [MIT license](LICENSE).
