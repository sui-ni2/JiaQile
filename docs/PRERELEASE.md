# 交齐了 0.2.0-rc.3 · 换队命名和共用材料核对

**用过 rc.2 的同学请检查文件名。** 逐份改名后，若切回统一前缀换队，再切回逐份命名，可能重新出现旧队名。换批请先点「清空材料」，重新选件和命名。已下载的文件请逐份核对。改前缀不会自动更换选件。

- 切回逐份命名时，同一前缀保留手动改名。新前缀按组名重新命名。用新前缀成功生成也会清除旧的逐份名称。
- 同名材料在任一组必交，其他组即使标了选填也会同步加入。旧版可能在未选件时预览成「跳过」。现在制表、换清单和分享预览都会提示共用去向。要从某组排除它，就删掉该组的这一行。匿名件请另起名称。
- 选填件未添加、更换失败和留空跳过分别显示。可用默认示例练习，只给「参赛声明」加一个问号再试跑，第二份结果从两页减到一页。

**用过 rc.1 的同学请注意。** 如果导入新版时报错，旧版可能仍允许按旧要求生成。首次选填件添加失败也可能被当成跳过。若遇到这两种情况，请打开正确的清单，确认是否缺件，重新生成并逐页核对。请保留原件，把两轮同名成品分开存放。

本版会在失败时暂停生成，允许重试或明确继续。更新清单时可查看新增必交、选填改必交和顺序变化。组织者和参与者可以对照清单码。它只用于比较要求，无法检验批次、来源或 PDF 内容。

若空白清单的文件名含「请用rc.2或新版」，请先更新。旧版无法打开以「【盖章】」或「［附页］」这类说明结尾的必交项。需要兼容旧版时，请组织者在所有组统一改用圆括号，核对哪些项目共用后重新分享。

把报名要求写成空白清单，其他人就能在自己的电脑上按顺序生成多份 PDF。一份材料只选一次，每份成品里的具体页码都能查。简体中文界面，桌面浏览器运行，无需账号，不上传文件。

## 按需下载一个文件

- **第一次体验**　下载 [自助试用包](https://github.com/sui-ni2/JiaQile/releases/download/v0.2.0-rc.3/JiaQile-0.2.0-rc.3-trial.zip)，完整解压到新文件夹，双击 `START.html`。内含应用、三份虚构材料和一份补件，按照引导完成报名、核对和更新。无需找人配合。
- **直接使用**　下载 [单文件 HTML](https://github.com/sui-ni2/JiaQile/releases/download/v0.2.0-rc.3/JiaQile-0.2.0-rc.3.html) 到电脑，用新版浏览器打开。聊天软件或网盘预览可能不会运行脚本。
- **需要完整离线目录**　下载 [完整离线包](https://github.com/sui-ni2/JiaQile/releases/download/v0.2.0-rc.3/JiaQile-0.2.0-rc.3-offline.zip)，完整解压后打开 `index.html`，附快速指南和一份参赛清单。

GitHub 自动列出的 Source code 文件供开发者使用。单页和离线目录的校验值在 `SHA256SUMS.txt`，自助试用包见 `TRIAL-SHA256.txt`。从可信的项目版本页下载。

## 试用边界

本版属于预发布。只处理可信的普通 PDF。单件最多 30 MiB，整批最多 80 MiB、300 页，共用材料按每次出现计算。请保留原件，提交前自行打开成品复核。工具不能验签、脱敏、确认资格或代为提交。历史通知已过期，所有练习件仅用于模拟。

自助核对仅适用于随包提供的虚构任务。对照文件名和内容时无需联网。切换任务会清空当前核对和反馈。反馈可跳过，复制和保存只在本地进行。如愿意公开分享体验，可在本项目 [Issues](https://github.com/sui-ni2/JiaQile/issues/new/choose) 选择「体验反馈」并仅粘贴预览文字，账号和正文会公开。请勿附文件、截图、姓名和路径。敏感问题见仓库中的 SECURITY.md。

## English

If you used individual names in rc.2 and then changed teams, check the saved filenames. Switching back to individual names could restore an earlier team's name. Clear materials with 清空材料 between teams. Changing the prefix alone leaves the selected files in place.

Individual names now survive a mode switch with the same prefix. Switching back with a different prefix resets names using the new prefix and group titles. Generating successfully with the new prefix also retires old edits.

A document required by one group goes into every matching position, including optional ones. The preview in rc.2 could show a skipped page before selection. This version explains the shared positions during revision and before sharing. Remove the line from groups that should omit the document. Use distinct labels for an anonymous copy and its original.

If an import or a first optional file selection failed in rc.1, check your saved results for omissions. Open the intended list, regenerate and review each page. This build pauses on these errors and shows requirement and order changes. Compare the checklist code with the organizer's notice. It cannot establish recency, authenticity or PDF contents.

Use rc.2 or newer if a required item ends with a qualifier such as 【盖章】 or ［附页］. The rc.1 reader rejects these lists. Sharing now flags this case in the preview and the suggested filename.

This desktop prerelease works offline. The interface is in Simplified Chinese. For a guided trial, extract the entire `-trial.zip` and open `START.html`. For the standalone app, save the HTML file and open it locally. The `-offline.zip` contains the unpacked app and quick start. Source code downloads are for developers.

Only use trusted ordinary PDFs. Keep originals, review every result and do not rely on this tool for signatures, redaction or submission. Exercises are fictional. No feedback is sent automatically. Public issue reports reveal your account and text. Do not attach documents, personal details or screenshots.
