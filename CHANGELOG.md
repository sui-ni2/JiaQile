# 版本记录 · Changelog

各版本的文件与发布时间见 [GitHub Releases](https://github.com/sui-ni2/JiaQile/releases)。

## 0.2.0-rc.2 · 补件核对 / Revision checks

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
