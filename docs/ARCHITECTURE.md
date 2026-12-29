# 运行方式与清单格式 · Architecture

## 数据流

1. [index.html](../index.html) 只加载本地样式和五个顺序固定的脚本。单文件版将脚本放在标记末尾，使用内容哈希限定可运行的代码与样式。两种版本禁止对外连接。学校来源是手动打开的普通链接。
2. [core.js](../core.js) 解析要求、合并同名项、计算实际文件名和生成计划。自定义清单作为一个完整单元，缺一项必交就暂不输出。历史练习中两所学校分别判断，各校内要求全部满足后才纳入计划。
3. [app.js](../app.js) 的材料映射只存在于页面内存。同一个标签对应一次选择。编辑或改名会递增修订号、撤销 Blob 链接。过时的异步结果不会再次出现。读取新清单时锁定冲突操作。无效替换保留原选择，明确重选或移除后才可继续。
4. [pdf.js](../pdf.js) 先核对整个计划的缺件、命名和大小，之后读取 File。已解析的共用文件复用至最后一个目的地。仅在仍有等长、不同标签的候选时保留原始字节用于逐一比较。同一输出的重复件会报错，跨组同件须核对后才给出链接。累计用量按实际引用次数计算。检查 PDF 外层结构、已知的非普通页面特性和页数后，通过 [pdf-lib](https://github.com/Hopding/pdf-lib) 逐页复制。区间从第 1 页开始且包含末页。一个计划内的任何解析错误都会阻止该批结果对外显示。
5. [rules.js](../rules.js) 保存两份过期练习。不同组允许复用，历史练习只通过显式的内部键共用，不能把同名校表自动视为相同。来源与人工核对项也是规则的一部分。

### 清单文本

```text
[输出组名]
必交材料
选交材料?

[第二份]
必交材料
另一件
```

- UTF-8，可有 BOM。支持 LF、CRLF、CR。文件 ≤ 16 KiB，正文 ≤ 4096 个 UTF-16 单元。忽略空行，去掉首尾空白，按 NFC 规范化。
- 组名括号接受 `[]`、`【】` 或 `［］`。标题末尾一个 `.pdf` 会省略。标题不区分大小写判重。每组至少一件必交，最多 8 组，总计至多 40 次出现。
- 末尾一个半角或全角问号表示可选。同组同名项无效。跨组材料名大小写有别，任一组必交则必须选择，选入后放进全部同名位置。要独立决定是否包含，使用不同标签。
- 每个组名、材料名和前缀最长 50 个 UTF-16 单元。拒绝路径分隔符、文件名保留符号、控制字符、部分不可见字符及末尾句点。逐份命名的主体最长 110 个单元。完整名称最多 255 个 UTF-8 字节。大小写冲突、重复扩展名和系统保留名会提示修正。操作系统或下载管理器仍可能改名。
- `serialize` 只从自定义规则生成组名、项目与选填标记。输出统一使用半角方括号、问号和 LF。历史练习、所选文件、前缀和本机别名不会自动加入。文本本身可包含手工写入的信息，预览后再分享。

### 修订与核对

- 仅识别本工具带码的完整建议名，可带版本提示及浏览器追加的 ` (1)` 等数字。导入时先解析正文，再比对标准化正文码。若不一致，使用原替换对话框一次核对两码、正文和已有选件。退出继续暂停，直至成功导入或明确恢复。接收方确认正文后，重新导出以该正文为准。普通名称、粘贴和取不到码的环境按原有流程处理。异步取码期间保持读取锁，检查修订号后才更新页面。

- 以 `serialize(custom(text))` 的 UTF-8 字节计算 SHA-256，取前 5 字节大写十六进制，中间加短横。正文不含末尾换行，下载名为 `交齐了-空白清单-XXXXX-XXXXX.txt`。不可用时回退到无代码的空白清单名，按正文核对。码不参与判定清单相同、较新、可信或合格。
- 若规范化后的某行以 `】` 或 `］` 结束，该行是带尾注的必交项。标准组名结尾为半角 `]`，选填项结尾为 `?`。rc.1 会把这种必交项当成残缺的标题。分享预览提示更新，并在建议文件名的「空白清单」后加 `-请用rc.2或新版`。不自动改变原文，以免把原本不同的标签合并成同一个共用项。
- 只比较当前页面前后两份要求。按规范化后的精确组名和材料名匹配，更名按移除和新增呈现。仅比较双方都保留的条目相对次序。整体必交变化对同名项去重，各组变化保留各自的可选性。
- 清单内一项在任一组必交，所有同名位置都会包含它。变更、预览和分享按合并后的必交状态解释选填位置。删组详情保留成员及其去向，便于核对摘要中折叠的名称。
- 逐份改名与去掉两端空白并做 NFC 规范化的前缀绑定。临时输入后撤销、取消生成或生成失败不丢旧改名。采用不同前缀切回逐份命名或成功生成时，清除旧改名。改名不清除选件。用弱引用集合比较上次生成与当前选件，数量只说明同一个选件对象仍在使用。重新选择同一磁盘文件不能据此判定是否同一内容。
- 选件、命名或尚未下载的自制清单受到替换影响时先预览。应用新要求或明确换批会清空选件、命名和旧链接。重导相同内容或贴入等价格式也要决定是否重选。失败后暂停生成和分享，重试或明确选择原清单才恢复。只清空材料不会解除暂停。

- 提醒只依据自制清单组名。匿名、明确标作「脱敏版」和其余组分开比较。不同类别选中相同材料键时先核对，未选的可选项不计。统一前缀比对使用 NFKC 和小写，检查完整文件名、跟组名相连的前缀或以空白、标点、符号分隔的完整片段。它不会搜索页面或改写名称。

### 边界与测试入口

| 边界 | 主要检查 |
| --- | --- |
| 文法与计划 | [清单](../tests/checklist.test.cjs)、[跨组与历史规则](../tests/workflow.test.cjs) |
| 交互状态 | [控制器替身](../tests/controller.test.cjs)、[真实浏览器回归](../tools/browser-check.cjs) |
| 文件完整性 | [PDF 用例](../tests/pdf.test.cjs)、[独立重读](../tools/verify-downloads.py)、[Firefox 阅读器](../tools/open-in-reader.cjs) |
| 发布与练习材料 | [白名单和 CSP](../tests/release.test.cjs)、[试用包](../tests/pilot.test.cjs) |

## English summary

The review cue distinguishes blind, explicitly redacted (脱敏版) and other custom headings. Only selections shared across categories count at download time. The entered prefix is compared in NFKC lowercase form, including standalone parts delimited by whitespace, symbols or punctuation and the prefix directly before the group title. It does not scan page contents or rewrite filenames.

The reader checks a code only in JiaQile's suggested filename, including the optional version hint and browser copy number. A mismatch uses the existing replacement dialog. Cancelling keeps generation and sharing paused until the user imports successfully or explicitly resumes. The reading lock and revision check cover the asynchronous comparison. A pasted or ordinarily named checklist needs manual comparison, as does a browser that cannot compute the code.

Individual edits belong to a trimmed, NFC-normalized prefix. Switching to individual names or completing a successful build with another prefix discards those edits. A weak set counts unchanged selections after a name edit. Reselecting a file from disk can give a new object even if the bytes are unchanged. The reminder makes no claim about identity or batch. Mixed required and optional positions share one file. Group removal details list affected labels.

The runtime is a local HTML page with classic scripts and no server. `core.js` parses plain text and resolves the plan. `app.js` holds file selections and invalidates asynchronous results on changes. `pdf.js` checks all assignments before reading, snapshots shared input once per batch, counts every use, copies whole pages and reports inclusive page ranges. Results only appear after the batch succeeds. Historical schools are independent eligibility units. A custom checklist requires all mandatory items.

A UTF-8 file may start with a BOM. Each bracketed heading starts an output. Each following nonblank line names a material, with an optional trailing question mark. Matching labels are NFC-normalized, case-sensitive and shared across groups. Headings are case-insensitively unique. The canonical text export omits all local selections, aliases and prefix settings. Review the labels for private information before sharing.

The optional comparison code uses the first five bytes of SHA-256 over canonical UTF-8 with no final newline. An unavailable digest omits the code from the filename. Matching codes are not proof of origin, recency or equality. Changes compare surviving items in relative order, and count newly required shared items once. Failed imports block generation and sharing until a successful retry or an explicit return to the previous list. Re-importing the same requirements with selections still needs a batch decision. Byte-identical inputs under different labels require review across outputs.

The share preview and filename flag required labels ending in 】 or ］. The rc.1 parser rejects those lines. Their spelling is preserved so distinct labels cannot be merged by an automatic punctuation change. This reminder works even without a digest.

The tool works with whole files from trusted sources. No inspection can guarantee content validity, safety, anonymity or a preserved signature. See [security](../SECURITY.md) and [release verification](RELEASING.md).
