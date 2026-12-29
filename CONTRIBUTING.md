# 参与交齐了 · Contributing

欢迎用中文或英文反馈。请先读[行为准则](CODE_OF_CONDUCT.md)和[隐私与安全](SECURITY.md)。只使用虚构材料。真实姓名、证件、学校系统截图、邮件、路径和私有文档都不应进入仓库或讨论。

## 不会写代码也能帮忙

**有一条公开要求，想知道能否做成清单？** 先[查已有提议](https://github.com/sui-ni2/JiaQile/issues?q=is%3Aissue)，没有同样的问题时可[直接提出规则](https://github.com/sui-ni2/JiaQile/issues/new?template=checklist.md)或[离线读模板](.github/ISSUE_TEMPLATE/checklist.md)。不用 Git、无需先试跑。只贴公开网页链接、适用单位与角色、年份和期限，再用虚构材料写出预期顺序和另交项。只改一处也请保留出处。请勿上传附件或截图，GitHub 会公开账号和正文。

例如，课程汇编的最后一项在两份通知里不同。[对照目录和课件两种要求](docs/COURSE.md)。想先练习时，在新标签页打开工具，点「编辑清单」，用下面的虚构清单**完整替换原文**。点「应用清单」后用模拟文件试跑并生成。资格核验有报名表和原件，共 2 页。匿名评审只有匿名版，共 1 页。

分开标签能避免自动复用，仍须选对两个版本。**工具不会匿名化文件。** 若要求匿名，请按通知用「逐份命名」去掉评审件文件名里的身份信息，另查正文和元数据。

也可以[对照两份已截止通知](docs/PAIRS.md)。同一项目报两奖与实名、匿名双版本，都要生成两份 PDF。哪些材料可以共用，先按通知和实际内容判断。

```text
[资格核验]
报名表
作品原件

[匿名评审]
作品匿名版
附录?
```

你可以独自体验，随时停止。试用包里打开 `START.html` 即可用虚构文件完成一次报名和补交。反馈可选，复制或保存只发生在本机。若选择在 Issues 留言，账号和文字会公开。不要附文件或截图。请说明是练习、实际使用还是自动化测试。

You can try the optional trial kit without an invitation. Feedback is voluntary. GitHub comments reveal your account and text. Share only a non-identifying note. Distinguish practice from actual use and automation.

- 写一份遇到的公开要求，附公开出处、年份、适用范围和失效日期。用虚构名称重新编写最小清单。说明哪些项目必交、哪些文件能共用，哪些只是在不同组里同名。
- 用内置模拟件试跑，告诉我们第一次在哪个按钮停住。反馈时提供浏览器及版本、单文件或解压版、复现步骤、预期与实际顺序。无需附 PDF。
- 核对一条过期规则，说明原文的明确要求和仍需人工判断的部分。不要把已过期清单推荐给当前申请者。

### 一次小贡献可以只改一项要求

打开[单文件版所在的下载页](https://github.com/sui-ni2/JiaQile/releases)，下载 HTML 后在本机打开。已有源码时直接打开 `index.html`。只用默认的参赛示例即可。

1. 点「用模拟文件试跑」和「生成 2 份 PDF」。在页面上核对「报名材料」和「资格复核」各两页。
2. 留在原页面，点「编辑清单」。只在末行「参赛声明」后加一个 `?`。点「应用清单」，核对「改为可选」提示。只用默认模拟件时直接生效。
3. 再次试跑、生成。第一份仍是报名表、在读证明（01、02）。第二份只剩在读证明（02），少的是参赛声明。模拟编号会随清单重新分配，比较其他版本时请按材料名和页序核对。

符合预期即可结束，无需留言。想接着做第二轮时，再点「编辑清单」，**先删掉「参赛声明」后的问号，恢复为必交**。然后只给第二组「在读证明」加问号。应用清单、试跑并生成。因第一组仍必交，两份都包含在读证明，页数回到 2 和 2。再删除第二组「在读证明」整行，保留必交的参赛声明，应用后再试一次。第二份这次只剩参赛声明。与最初把参赛声明改为可选时相比，同样是 1 页，内容已不同。更多变动见[初版](examples/competition.txt)与[修订版](examples/competition-revised.txt)。

**想演示另一种页序？** [先查重](https://github.com/sui-ni2/JiaQile/issues?q=is%3Aissue)，再[写一个虚构场景](https://github.com/sui-ni2/JiaQile/issues/new?template=scenario.md)或[离线读模板](.github/ISSUE_TEMPLATE/scenario.md)。说清改了哪一行、希望各份保留什么。没试过可只写预期。账号和文字会公开，请勿附清单码、文件、截图或个人信息。

例如，虚构活动第二轮只收新增的承诺书，报名表不应再出现在补件 PDF 里。说明这一处差异即可。如果程序实际生成的页序与清单不符，请用[问题反馈](https://github.com/sui-ni2/JiaQile/issues/new?template=bug_report.md)提供虚构复现。涉及隐私风险请按[私密报告说明](SECURITY.md)处理。

若贡献代码，参考[成对清单的断言](tests/checklist.test.cjs)，先覆盖变更前后、缺件阻断和共用页顺序。维护者会核对适用范围、来源、许可和测试，决定是否收录到源码或离线示例。发行文件需要列入白名单。

## 开发与审阅

1. 在自己的分支保留原有修改。先读 [AGENTS.md](AGENTS.md)、[架构与格式](docs/ARCHITECTURE.md) 和相关测试。使用 Node.js 22.2 或更高版本。普通用户无需这些开发工具。
2. 先运行 `node --test`。用一份最小合成案例展示错误，再做小范围修改。逻辑测试与生成文件的页序核验都要保留。避免无关格式化和未经讨论的运行依赖。
3. 跑受影响的 `node --check`、完整 `node --test` 和 `git diff --check`。涉及可见交互、生成或打包的变更，请按[复验指南](docs/RELEASING.md)在真实浏览器中核对两种发行格式。新贡献者可如实列出缺少的环境，由维护者在合并前补测。
4. 提交 PR 时说明受影响的用户、复现方法、变化、验证结果与遗漏。同步两份 README 或解释为何无须更新。第三方内容须提供明确来源和兼容许可。贡献按本项目 [MIT 许可](LICENSE)提供。
5. 审阅优先看错误成品、隐私、原件保护、离线启动和兼容性。不要上传测试目录、真实数据、第三方压缩包或未经审查的生成代码。维护者会根据实际问题决定发布节奏。

## English

Chinese and English reports are welcome. Read the [code of conduct](CODE_OF_CONDUCT.md) and [privacy policy](SECURITY.md). Use fictional inputs only. Keep real names, IDs, paths, screenshots, private correspondence and application documents out of issues and pull requests.

**Have a public requirement to suggest?** [Check past proposals](https://github.com/sui-ni2/JiaQile/issues?q=is%3Aissue), then [suggest a rule](https://github.com/sui-ni2/JiaQile/issues/new?template=checklist.md) or [read the template offline](.github/ISSUE_TEMPLATE/checklist.md). No Git skills or prior test run required. Even for a single change, cite the public notice, scope, role, year and deadline. Give the expected order and separate submissions using fictional labels. Your GitHub account and text will be public. Never attach files or screenshots.

Compare the two historical [course packet examples](docs/COURSE.md). For practice, open the app in a fresh tab. Click 编辑清单 (Edit) and **replace all existing text** with the fictional block near the top of this page. Apply, try the samples and generate. Expect Form and Original in the first output and only the anonymous version in the second, two pages and one page.

Separate labels prevent automatic reuse. Select the right versions yourself. JiaQile cannot anonymize documents. If required, use 逐份命名 (Name files individually) to remove identifying information from the review filename. Check the text and metadata too.

[Compare two expired notices](docs/PAIRS.md#english). Two prize nominations and a named and anonymous pair both need two PDFs. Check each requirement and file before reusing it.

Good first contributions include a clearer error message, a small regression test with synthetic pages, a translation fix, or a blank checklist based on a public notice. Give the source, applicable year, limits and expiration. Mark required, optional, shared and version-specific items explicitly. Distinguish source facts from your interpretation.

### Try a one-character change

Open the standalone HTML from [Releases](https://github.com/sui-ni2/JiaQile/releases) or the source folder's `index.html`. Use the default example.

1. Click 用模拟文件试跑 (Try sample files), then 生成 2 份 PDF (Generate two PDFs). Both outputs should have two pages.
2. Stay in the same tab. Click 编辑清单 (Edit). Append `?` to the last line 参赛声明 (Declaration). Click 应用清单 (Apply) and check for 改为可选 (Now optional). With only the default samples, the change applies immediately.
3. Try the samples and generate again. Registration still contains Form and Enrollment (01, 02). Eligibility review now contains only Enrollment (02). The declaration page disappeared. Sample numbers can change in other revisions, so compare material names and page order.

If everything matches, you are done. For a second exercise, click 编辑清单 again. **Remove the question mark from 参赛声明 first to make the declaration required again.** Add a question mark only to 在读证明 (Enrollment) in group two. Apply, try the samples and generate. Both outputs have two pages again because group one requires Enrollment. Delete the Enrollment line from group two, keeping Declaration required. Apply and try again. The second output now has only Declaration. Compare the two one-page results by content. For more changes, see the [first list](examples/competition.txt) and the [revision](examples/competition-revised.txt).

**Would you arrange the pages differently?** [Check past issues](https://github.com/sui-ni2/JiaQile/issues?q=is%3Aissue), then [describe a fictional example](https://github.com/sui-ni2/JiaQile/issues/new?template=scenario.md) or [read the template offline](.github/ISSUE_TEMPLATE/scenario.md). Give the changed line and expected contents of each output. If untested, describe the expected result only. Your account and text will be public. Omit codes, files, screenshots and personal details.

For example, a fictional second round might require just the new declaration, with no repeat of the registration form. If the app produces a different order from the checklist, [report a bug](https://github.com/sui-ni2/JiaQile/issues/new?template=bug_report.md) with a fictional reproduction. Follow [private reporting guidance](SECURITY.md) for sensitive issues. For a code contribution, start with the [paired assertions](tests/checklist.test.cjs) and review the release allowlists.

Preserve local work and start on a topic branch. With Node.js 22.2 or newer, run `node --test` before editing. Demonstrate the issue, make a focused change, then run `node --check` on changed scripts, `node --test` and `git diff --check`. Follow [release verification](docs/RELEASING.md) for UI, file-handling and packaging changes. Keep the app functional from local files, with no analytics, sign-in or remote dependencies.

Describe the user impact, expected and actual behavior, verification and missing environments in your PR. Keep both READMEs consistent. Do not submit generated archives or personal test artifacts. Provide sources and compatible licenses for third-party content. Contributions are made under the [MIT license](LICENSE).
