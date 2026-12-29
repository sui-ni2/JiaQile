# 版本记录 · Changelog

各版本的文件与发布时间见 [GitHub Releases](https://github.com/sui-ni2/JiaQile/releases)。

## 0.2.0-rc.6 · 脱敏版核对与试用命名 / Redacted copies and trial filenames

- 「脱敏版」等组名与普通件、匿名件分开核对。检查跨组实际共用的材料和改名后仍保留的统一前缀。文件名前加序号或把队名移到末尾也会核对完整片段。仍须按通知检查，工具不做脱敏。
- 自助试用两轮改用不同前缀。补件时填「青禾队补件」，核对本轮成品。正式材料的命名规则不变。
- Check selected files shared across ordinary, anonymous and explicitly redacted groups. Also check recognizable common prefixes after numbering or reordering a filename. Verify what must be kept or hidden. The tool cannot redact files.
- The guided trial uses a different prefix for the second round to keep both pairs of files. Naming rules for actual submissions are unchanged.

## 0.2.0-rc.5 · 匿名件下载前核对 / Anonymous output review

- 组名明确标为匿名或盲审时，检查是否与其他普通组共用选件，或在匿名文件名中沿用统一前缀。出现提醒后可改清单重选、改名或核实后继续。工具不会匿名化，仍须检查文件名、每一页和元数据。
- For recognized anonymous or blind review headings, check for selected files shared with other groups and names that keep the common prefix. Edit the list and reselect files, rename the output, or confirm after review. Check filenames, pages and metadata yourself. The app cannot anonymize documents.

## 0.2.0-rc.4 · 清单码核对 / Filename and checklist codes

- 标准下载名与正文的清单码不一致时，先展示正文、两个码和变化。另选或取消不会清除现有材料，退出后暂停生成和分享。只在明确确认后使用正文。
- JiaQile flags a mismatch between the code in a suggested filename and the text inside the file. Inspect the text or select another checklist. Cancelling keeps current selections and pauses generation and sharing.

## [0.2.0-rc.3](https://github.com/sui-ni2/JiaQile/releases/tag/v0.2.0-rc.3) · 换队命名与共用页 / Team names and shared pages

- 修复切回逐份命名时带出旧队名的情况。使用新前缀切回逐份命名或成功生成会清除旧别名。改名时提示还有几项沿用上次选件，改前缀不会换文件。换批请先清空材料。
- 当同名项在一组必交、另一组选填时，预览和分享窗口会说明哪些位置同步加入。未添加、更换失败与跳过分别显示。删组时列出受影响的材料。清单格式、选件规则和页序不变。
- [只改一个问号的练习](CONTRIBUTING.md)可核对哪些页保留。增加换队文件名与内容、共用页去向和练习结果的下载回归。
- Changing teams could bring back a previous team's individual filename. Switching to individual names or successfully generating under a new prefix now clears old edits. A reminder counts selections still in use after a rename. Clear materials before changing batches.
- Previews and sharing explain when another group's requirement forces inclusion. Failed optional picks and replacements are distinct from skipped items. Removed groups list the affected materials. The format and output rules are unchanged.
- The [one-character exercise](CONTRIBUTING.md) demonstrates which pages stay. Browser tests verify the actual names and page sequences for both teams and the exercise.

## [0.2.0-rc.2](https://github.com/sui-ni2/JiaQile/releases/tag/v0.2.0-rc.2) · 补件核对 / Revision checks

- 修复清单导入失败后改名仍能按旧要求生成的问题。暂停生成和分享，重试或明确恢复后继续。首次选填件失败须重选或明确跳过。拒绝有空白间隔的重复 PDF 后缀。
- 预览新增必交、选填转必交、分组和顺序变化。保留原有纯文本格式，清单码可用于对照通知。同内容重导也能选择换批。另附可改写的[补件清单](examples/competition-revised.txt)。
- 可手动复制不含选件、标签或本机名称的转发说明。不同标签下的改名副本需在下载前确认共用。仍需人工核实匿名、来源和适用批次。
- 必交材料名可以带有「【盖章】」一类尾注。遇到 rc.1 无法读取的清单，在分享预览和清单文件名里提示版本要求，保留原文。
- Failed imports now pause generation and sharing. Failed optional selections need a retry or explicit skip. Duplicate PDF extensions separated by whitespace are rejected.
- Review new requirements and relative order changes before replacing work. Compare checklist codes with the organizer's notice, including across sessions. A revised example and a separate, optional handoff note preserve the text format. Byte-identical files under different labels prompt a review. Always check anonymity, source and batch manually.
- Required items may end with qualifiers such as 【盖章】. Sharing flags the rc.1 incompatibility in the dialog and the suggested filename without rewriting any labels.

## [0.2.0-rc.1](https://github.com/sui-ni2/JiaQile/releases/tag/v0.2.0-rc.1) · 预发布版 / Prerelease

### 用户可见变化

- 新增独立的自助试用包。练习初次报名和补件，核对两份成品，按意愿导出本地文字反馈。原单文件和离线包内容保持不变。

- 单文件 HTML 可独立离线打开，完整 ZIP 附快速指南和空白清单。默认示例与说明和附件一致，三个必交件生成两份 PDF。
- 首页直接选择或按行拖放材料，编辑清单时给出行号和错误原因。支持中文括号和问号、统一前缀或本机逐份命名。导出前预览纯文本。
- 显示共用去向、可选项、实际页码区间、文件大小和合并进度。支持取消与重试。替换失败保留原选件并阻止误生成。
- 修复共用项重复计数、异步操作的旧结果、保留模拟身份、空表单误拒和无效批注残留。识别本版本的练习输出和独立合成试用件。

### 维护变化

- 保留两校历史规则的年份、来源、人工核对和条件项。加入隐私边界、双语使用说明、贡献文档、Issue/PR 模板和[试用设计](docs/PILOT.md)。
- 增加可复现的构建与校验、快照式输入复用、离线浏览器回归、独立阅读器复核和只读 CI。实际验证见[本地记录](docs/VALIDATION.md)。

### English

The optional self-guided trial contains the exact standalone app, initial and revised exercises, local comparison with synthetic outputs, and an optional text note. The original app and offline ZIP remain byte-identical.

Standalone and ZIP builds work from disk. Participants can select or drop files, review shared destinations, choose exact output names and verify actual page ranges. Organizers can preview the exported text. Invalid replacements, duplicate counts, stale results and practice-file reuse receive explicit handling. Release checks cover deterministic builds, synthetic documents, clean browsers and independent readers. See [release verification](docs/RELEASING.md) for reproduction.

## 初始原型 · Baseline

早期原型 包含文本清单、两校历史练习、浏览器内 PDF 处理及初始自动化测试。
