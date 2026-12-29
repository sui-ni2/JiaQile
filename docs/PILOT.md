# 从第一次交接到持续维护

**自助试用**　从[预发布版](https://github.com/sui-ni2/JiaQile/releases/tag/v0.2.0-rc.5)下载试用包即可独自体验。无需邀请，反馈自愿。以下小组对照方案供自愿参与者参考，不代表已有真人试用结果。

## 默认从自助试用开始

**换队与共用项**　rc.2 中，逐份改名后换统一前缀再切回，可能恢复旧队名。换批请先「清空材料」，再选件和命名。若同名项在任一组必交，即使另一组写着「跳过」，生成时也会加入。rc.3 修正了命名和预览，仍须核对实际成品。

**清单码不一致**　从 rc.4 起会核对标准下载名和正文。两码不同时请对照最新通知，拿不准就点「另选清单」。按 Esc 会保留选件，暂停生成和分享。自助试用包使用普通文件名，按页面描述逐项核对即可。

**补件核对**　如果之前使用 rc.1 时导入或添加选填件失败，请先用新版打开正确清单并重新选件。补件时在原页面核对新增必交和顺序。同一批补件与下一批主动复用分开记录。

完整解压 [JiaQile 试用包](https://github.com/sui-ni2/JiaQile/releases/download/v0.2.0-rc.5/JiaQile-0.2.0-rc.5-trial.zip) 到新文件夹。无需安装、注册或提供任何联系方式。也可以跳过练习，直接使用单文件应用。

1. 解压后打开 `START.html`，从这里启动同目录的交齐了。用「练习」中的社团清单、三个文件和「青禾队」前缀生成第一轮。两份成品各三页。
2. 手工按页核对，或在原试用页一次选中两份成品。再选「补交获奖证明」，导入「补件」中的新版清单，重新选三份原件并追加证明，成品为四页和三页。rc.6 试用包第二轮填「青禾队补件」。旧包仍填「青禾队」，两轮同名，请分开保存。重复下载同一轮时留意浏览器增加的编号，不要覆盖旧件。切换任务会清空当前核对和反馈。
3. 自检只在本机比对本轮两个指定名称、长度和逐字节内容。错名或大小不符时不读正文。另存、转印或被浏览器加上序号都会影响核对。这项检查不能用于正式作业或个人文档。
4. 反馈可完全跳过。愿意记录时从固定选项中生成预览，可以复制或另存为纯文本。不会主动发送、访问剪贴板中的现有内容或自动读取浏览器版本。选择复制会把预览写入系统剪贴板。公开 Issue 会显示 GitHub 账号和正文，请用户自己决定是否分享。没有公开入口时无需转交。

**维护者每周只汇总实际收到的反馈。** 记录观察期、来源链接、版本、体验类型、具体受阻步骤、能否用合成件复现、修复与复验链接。相同问题重复留言单列，未确认的真实使用和复用写「未知」。可自愿公开的练习反馈只能证明该次自述。没有遥测，无法知道总试用人数、留存率或全部用户的成功率。若一直无人反馈，优先检查公开下载是否可达、说明是否清楚和哪里无法启动。

## 有人自愿参加时再做小组对照

一个组织者能否读懂一份通知、制好清单并只发文本，再由其他人独立完成？如果把制表、答疑、返工都算进去，整个小组是否节约了时间？

## 操作手册

维护者运行 `node tools/pilot.cjs`，会在 `work/pilot` 生成独立试用 ZIP。已有同名包时指定新目录。包内文本和 PDF 由[生成器](../tools/pilot.cjs)构建，工具本体另行提供。模拟件只有英文识别码和虚构内容，不含真实材料。

| 次序 | 甲组 | 乙组 |
| --- | --- | --- |
| 首轮 | A 社团招募，沿用原方法 | A 社团招募，使用交齐了 |
| 第二轮 | B 阅读计划，使用交齐了 | B 阅读计划，沿用原方法 |
| 约一周后 | B 的要求发生变化 | A 的要求发生变化 |

- 主持人保留「核对用」和「一周后」。每轮只发对应文件夹。两种方法用相同的虚构要求和文件，原方法允许使用平时的本地工具。提前声明练习件不可提交。
- 工具轮由组织者直接阅读「要求.txt」并自己制表。参与者只接收该清单和本轮要求、材料。不要在独立操作前演示。遇到卡点可以求助，按实际情况计入。任何方法涉及上传时停下，改用离线替代并记录偏差。
- 每人从打开任务要求开始计时，到打开两份成品并说检查完为止。主持人只需在当地核对编号、文件名和页序。记录第一次结果，再记录修正与答疑时间。独立计入组织者制表时间。不开录屏、不收成品、不采集身份。
- 下轮只发变更说明和补件，不提示该用什么方法。观察组织者是否主动找回清单、改动后重发，接收方是否能辨认旧版并完成。未回访与没有复用分开记录。

### 怎样判定

| 指标 | 计算方式 |
| --- | --- |
| 首次全对率 | 两份都命名正确、页序完整且没有漏件或多件的人数 ÷ 开始该轮的人数。放弃者计入分母。 |
| 独立完成率 | 没有求助且完成核对的人数 ÷ 开始人数。另列中途退出与无法打开的人数。 |
| 每组总人时 | 制表分钟 + 组织者答疑分钟 + 参与者累计操作分钟，包含返工。另报中位数，超时或放弃单列。 |
| 自主复用 | 实际再次用上旧清单的小组 ÷ 有第二次任务且完成回访的小组。列出具体分子和分母。 |

首轮样本小，只用来找障碍。比较同任务的两组差异并说明熟练度与顺序影响。两组都能独立制表，工具轮正确率不降低、总人时减少，并且看到实际复用，才考虑扩大。出现隐私误发、错误页序或丢件先暂停试用。若主要成本在写清单，优先修复真实制表障碍。若仅单人受益则优先改善个人的多份输出。禁止将试用包生成次数、下载次数或自动测试折算成使用人数。

## 公开后的维护节奏

- **每周**　维护者清理重复问题，复现时只用合成材料。优先处理隐私、内容丢失、顺序和误导性命名，再处理兼容性与便利性。给每项缺陷写复现步骤和回归结果，回应或说明暂缓理由。
- **出现严重问题时**　暂停推荐受影响版本，私下核实影响，提醒用户保留原件和重新核对旧成品。在已有版本页面写清范围。使用新版本号发修复，不替换旧文件。操作遵循[安全政策](../SECURITY.md)和发布授权。
- **有可验证改动时**　跟进 PR、记录审阅和测试，更新中英文说明与版本记录。重做依赖核对、断网实测、下载再读及校验值。不要为了频率制造空版本。
- **每月**　复核模板来源、过期标识、依赖公告和维护负担。只在得到同意后发布无法识别个人的汇总。若无人复用，说明情况并重新检查[定位](RESEARCH.md)。不在应用内加跟踪。

## English

In rc.2, returning to individual names after changing the prefix can restore a previous team’s name. Clear materials with 清空材料 before changing batches. A required item appears in every matching position even when the rc.2 preview says it will be skipped. The rc.3 release corrects naming and preview behavior. Verify the saved files.

If the code in a suggested filename differs from the text, check the latest notice and choose 另选清单 to pick another file. Escape preserves selections and pauses generation and sharing. The trial uses ordinary filenames. Follow the on-screen instructions to check them.

The linked trial is optional. Stop and recheck selections if an import or optional file failed. Stay in the same tab for a revision, check the change from optional to required and reselect the inputs. Use 青禾队 for the first task. In the rc.6 kit use 青禾队补件 for the update. Older kits use 青禾队 for both tasks. Save those rounds separately. Repeated downloads may still add a number to a filename. Never overwrite previous results. A correction in one batch and a fresh decision to reuse the tool for a later batch are different observations. Record each only if voluntarily reported.
