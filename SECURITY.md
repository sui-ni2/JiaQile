# 隐私与安全 · Privacy and security

## 处理范围

- 工具在你打开的页面里读取选中的材料，生成的下载链接指向浏览器内存中的 Blob。应用代码不上传文件，不接收远程清单，不使用遥测、账号、服务器、外部字体或浏览器持久存储。点击历史样本的学校链接会在新标签页打开校方网站。
- 分享时只把组名、材料名和选填标记序列化为 UTF-8 文本。输入到这些位置的个人信息同样会被导出。请在预览页逐行检查。不要发整份申请、浏览器截图、真实文件名或路径给维护者。
- 清单码在本机从规范化的空白清单生成。码会出现在页面、转发说明和清单下载名中。它可以关联相同要求，不能用来认证来源、隐藏敏感标签、判断新旧或确认 PDF 内容。点击「复制说明」只写入展示的步骤、版本提醒、仓库网址、份数和可用清单码，剪贴板可能同步。项目地址只是文字，程序不向该地址发送数据。
- 改动输入会撤销页面里的旧下载链接。清空材料保留清单，已下载文件和原件仍存在。浏览器、操作系统、扩展、备份程序或同步盘可能留下记录。页面无法承诺彻底擦除内存或磁盘数据。敏感材料请在可信设备和位置处理。

## 文件边界

自助试用页只在你主动选择时核对两份练习结果，文件名及大小均符合预期才会读取字节。它不会解析个人 PDF。反馈文字只由固定选项生成，与所选文件分开。切换任务或清空反馈不会删除已经下载、复制或公开的内容。复制按钮只写入预览文字，系统剪贴板可能同步。公开 Issue 会展示账号和消息，反馈与公开留言均为自愿。

仅处理来源可信的普通 PDF。工具会拒绝识别出的签名标记、加密、交互域、附件及部分动作。它不是恶意文档检测器，也不能验签、脱敏、核实资格或证明材料内容正确。没有识别出问题不代表文件安全或有效。

重组可能保留批注、链接、页内元数据或隐藏内容，也可能损坏书签、跳转和无障碍信息。请保留原件，逐页复核。签章、匿名与正式提交要求以接收方为准。不要把源文件和匿名版本设成相同标签。

不同标签下的文件逐字节相同时，跨组下载须先确认共用。重存后字节会变，身份信息仍可能保留。选填件添加失败时请重选或明确跳过。新清单导入失败时请先核对要求，勿用原清单提交新版。

同名材料会共用一份文件。rc.4 及更早版本可能直接提供带统一前缀和同一批页面的匿名件。请检查已生成的文件。rc.5 起，部分明确的组名（如「匿名版」「盲审稿」「Anonymous copy」）会触发提醒。如果该组与未标作匿名的组共用已选材料，或成品名仍带可识别的统一前缀，须先核对再下载。内置模拟件跳过这一步。组名识别可能出错，材料名、任意自定名称和文档内容均不能据此判定。工具不会匿名化。请逐份核对文件名、页面、批注、标识和元数据。

rc.5 可能漏掉「脱敏版」组名和移到文件名中间、末尾的前缀。请检查旧成品。rc.6 把「报告（脱敏版）」等单独识别，保留与匿名件、普通件之间的共用提醒。它只比对当前填写过的统一前缀，无法识别任意姓名。按通知确认要保留和要隐藏的内容。未经处理的页面不会因改名或确认而改变。

本版本会为自身练习成品写入识别标记，拒绝再次作为输入。试用包的模拟原件有独立标记，不能与其他选件混用。重存、转印或外部生成的文件不保证能识别，请人工核对。容量与页数限制不能覆盖所有内存或性能问题。

取消会在处理步骤之间生效。正在解析的复杂文件仍可能使标签页长时间无响应或耗尽内存。保留原件和清单，必要时关闭该标签页，不要反复尝试异常文件。维护者应持续跟踪 [pdf-lib 资源占用问题报告](https://github.com/Hopding/pdf-lib/issues/1777)。本项目没有复现该上游报告。

## 报告问题

当前审查范围是最新候选版和后续受维护发布版。报告请说明版本、浏览器类别、预期行为、可能影响与最少的合成复现步骤。发现可能泄露隐私、错误输出或导致材料丢失的问题时，先停止处理受影响的文档，保留原件。

发现潜在漏洞时请使用 [私密漏洞报告](https://github.com/sui-ni2/JiaQile/security/advisories/new)。若入口不可用，请仅请求维护者提供私密渠道，不在公开 Issue 写入敏感细节。

## English

The separate trial checks two synthetic results locally. Only exact expected names and lengths permit a byte comparison. Feedback is optional and limited to a fixed set of choices. Copying writes the preview to your system clipboard, which may sync. Reset does not remove saved notes, clipboard data or public posts. Public GitHub issues show your account and text.

JiaQile processes the selected input files on your device and creates temporary browser download URLs. The app does not send files, automatically load remote lists, or use telemetry, accounts, external fonts or persistent browser storage. Following a historical source link opens a university website.

The exported UTF-8 checklist includes group and item labels and optional markers. It can contain personal details you type into those labels. Check the preview before sharing. Reset keeps the checklist. Original files, downloads, system history, extensions, backups and synced directories are outside the app's control. Revoking a URL does not securely erase data.

The locally derived code may link identical checklists. It appears on screen, in the suggested text filename and in the optional organizer note. It provides no confidentiality, origin verification, recency or PDF validation. Clicking 复制说明 writes only the displayed steps, version guidance, repository URL, output count and available code to a clipboard that may sync. No link is opened or contacted by the app.

Byte-identical files under different labels require review across outputs. A re-saved document may still expose identity without triggering this check. Retry failed imports and missing optional inputs before relying on a result.

Matching labels reuse one file. In rc.4 and earlier a review copy can inherit the same pages and filename prefix without a warning. Check existing results. Starting with rc.5, recognized group titles such as “Anonymous copy” or “Blind review” prompt a check if another group outside that set uses the same selection or the output name retains a recognizable common prefix. Built-in simulations skip this step. The title check can miss cases or flag intentional reuse. It cannot judge arbitrary filenames, item labels or document contents. Review filenames, pages, logos, annotations and metadata manually.

The rc.5 release can miss 脱敏版 headings and prefixes moved into or to the end of a filename. Check existing results. The rc.6 release treats explicit headings such as 报告（脱敏版） as a separate group for sharing checks. It compares the current prefix only and cannot detect arbitrary names. Follow the notice on what to keep and what to hide. Neither renaming nor confirming changes any page.

Use trusted, ordinary PDFs. Input checks reject recognized encryption, signature markers, interactive forms, attachments and certain actions. This is no guarantee of safety or validity. The app cannot redact, verify signatures or inspect eligibility. Hidden content, annotations, links or page metadata may survive. Navigation and accessibility information can change. Keep originals and check every output. Re-saving practice documents can remove the marker used to recognize them.

Cancellation takes effect between steps. Parsing a complex document can still stall the tab or exhaust memory. Keep the original files and checklist. Close the affected tab if needed and avoid retrying a problematic file. The linked upstream report has not been reproduced in this project.

For a sensitive issue in the current candidate or maintained release, use [private vulnerability reporting](https://github.com/sui-ni2/JiaQile/security/advisories/new). If it is unavailable, ask for a private channel without disclosing details publicly. Include the version, browser family, impact and minimal synthetic steps. Never provide real application material, identifying paths or unredacted screenshots.
