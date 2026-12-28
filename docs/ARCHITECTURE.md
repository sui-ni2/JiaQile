# 运行方式与清单格式 · Architecture

## 数据流

1. [index.html](../index.html) 只加载本地样式和五个顺序固定的脚本。单文件版将脚本放在标记末尾，使用内容哈希限定可运行的代码与样式。两种版本禁止对外连接。学校来源是手动打开的普通链接。
2. [core.js](../core.js) 解析要求、合并同名项、计算实际文件名和生成计划。自定义清单作为一个完整单元，缺一项必交就暂不输出。历史练习中两所学校分别判断，各校内要求全部满足后才纳入计划。
3. [app.js](../app.js) 的材料映射只存在于页面内存。同一个标签对应一次选择。编辑或改名会递增修订号、撤销 Blob 链接。过时的异步结果不会再次出现。读取新清单时锁定冲突操作。无效替换保留原选择，明确重选或移除后才可继续。
4. [pdf.js](../pdf.js) 先核对整个计划的缺件、命名和大小，之后读取 File。共用文件只在一次生成中保留至最后一个目的地。累计用量按实际引用次数计算。检查 PDF 外层结构、已知的非普通页面特性和页数后，通过 [pdf-lib](https://github.com/Hopding/pdf-lib) 逐页复制。区间从第 1 页开始且包含末页。一个计划内的任何解析错误都会阻止该批结果对外显示。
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

### 边界与测试入口

| 边界 | 主要检查 |
| --- | --- |
| 文法与计划 | [清单](../tests/checklist.test.cjs)、[跨组与历史规则](../tests/workflow.test.cjs) |
| 交互状态 | [控制器替身](../tests/controller.test.cjs)、[真实浏览器回归](../tools/browser-check.cjs) |
| 文件完整性 | [PDF 用例](../tests/pdf.test.cjs)、[独立重读](../tools/verify-downloads.py)、[Firefox 阅读器](../tools/open-in-reader.cjs) |
| 发布与练习材料 | [白名单和 CSP](../tests/release.test.cjs)、[试用包](../tests/pilot.test.cjs) |

## English summary

The runtime is a local HTML page with classic scripts and no server. `core.js` parses plain text and resolves the plan. `app.js` holds file selections and invalidates asynchronous results on changes. `pdf.js` checks all assignments before reading, snapshots shared input once per batch, counts every use, copies whole pages and reports inclusive page ranges. Results only appear after the batch succeeds. Historical schools are independent eligibility units. A custom checklist requires all mandatory items.

A UTF-8 file may start with a BOM. Each bracketed heading starts an output. Each following nonblank line names a material, with an optional trailing question mark. Matching labels are NFC-normalized, case-sensitive and shared across groups. Headings are case-insensitively unique. The canonical text export omits all local selections, aliases and prefix settings. Review the labels for private information before sharing.

The tool works with whole files from trusted sources. No inspection can guarantee content validity, safety, anonymity or a preserved signature. See [security](../SECURITY.md) and [release verification](RELEASING.md).
