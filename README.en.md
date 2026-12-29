# JiaQile · 交齐了

[简体中文](README.md) · [Quick start](QUICKSTART.txt) · [Contribute](CONTRIBUTING.md) · [Release checks](docs/RELEASING.md)

**Share the requirements once. Each person builds their own PDFs offline.** An organizer writes a small, readable checklist. Participants choose a file for each item on their own computers. If a document belongs in two outputs, they select it once and can see the page range in each result.

JiaQile is designed for groups preparing repeated submissions, such as club registrations and competition reviews. It needs no account or server. The app has no upload or analytics features. The interface is in Simplified Chinese. The steps below give the exact button labels.

**[Download the app](https://github.com/sui-ni2/JiaQile/releases/download/v0.2.0-rc.4/JiaQile-0.2.0-rc.4.html)** · [Guided trial ZIP](https://github.com/sui-ni2/JiaQile/releases/download/v0.2.0-rc.4/JiaQile-0.2.0-rc.4-trial.zip) · [Offline folder ZIP](https://github.com/sui-ni2/JiaQile/releases/download/v0.2.0-rc.4/JiaQile-0.2.0-rc.4-offline.zip) · [v0.2.0-rc.4 prerelease & checksums](https://github.com/sui-ni2/JiaQile/releases/tag/v0.2.0-rc.4)

**Upgrading from rc.3**  The old reader shows the code computed from the text. The filename may still refer to a different revision. Check the text against the latest notice. After editing a saved list, export it again and update the instructions.

**Upgrading from rc.2** — Check for old filenames if you switched back to individual naming after changing teams. Use 清空材料 (Clear materials) between batches, then select files and name them again. A required item also appears in matching optional positions. Review the saved PDFs before submitting.

![The practice run shows three required items and two PDFs. Enrollment appears on page 2 of the first output and page 1 of the second.](docs/images/practice.png)

## Open the app

This version is a prerelease. Use a trusted copy and a recent desktop browser.

| What you have | What to open |
| --- | --- |
| `JiaQile-<version>.html` | Open the downloaded file directly. It includes all runtime dependencies. |
| `JiaQile-<version>-trial.zip` | Extract everything and open `START.html`. The guided trial includes the app, fictional documents and a local answer check. |
| `JiaQile-<version>-offline.zip` | Extract the whole archive to a new folder, then open `index.html`. |
| Source checkout | Open `index.html` at the project root. Keep the neighboring files and `vendor` folder in place. |

No installation or command line is required. A chat or cloud-drive preview may disable JavaScript. Save the file locally first.

**Self-guided exercise.** Keep `START.html` open. Click 打开交齐了 (open app), import `练习/社团清单.txt` and select the three matching PDFs. Use the prefix 青禾队. Download both results and select them together on the original tab to check the names and exact contents locally. For the optional update, use the revised list and additional file in `补件`. Save the second pair in a different folder. Only this exercise has reference answers.

No invitation or response is needed. The trial can generate an optional local note using fixed choices. Nothing is sent automatically. If you choose to post it publicly in [GitHub Issues](https://github.com/sui-ni2/JiaQile/issues/new/choose), your account and the text will be visible. Do not share documents or screenshots.

**Try the built-in example.** On 我的清单 (My checklist), select 用模拟文件试跑 (Try sample files), then 生成 2 份 PDF (Generate two PDFs). Click each filename to download it and open the saved files. Check the SAMPLE numbers.

| Output | First page | Second page |
| --- | --- | --- |
| 模拟同学-报名材料.pdf | 01 Registration | **02 Enrollment** |
| 模拟同学-资格复核.pdf | **02 Enrollment** | 03 Declaration |

The optional award certificate was skipped. Click 清空材料 (Clear materials) before using your own documents. Never submit practice files.

### If someone sent you a checklist

**Check the latest notice.** An edited text file can still have another revision's name. Compare the code on screen with the notice and check the required items and order. If a code in the suggested filename disagrees with the text, rc.4 shows both codes and the checklist before import. Choose 另选清单 to pick another file. Escape keeps the current selections and pauses generation and sharing. Choose 已核对，使用正文 only if the displayed text matches the notice. Check other filenames, pasted text and lists without codes line by line.

1. Click 打开清单 (Open checklist) to load their `.txt`. For pasted text, click 编辑清单 (Edit checklist) and then 应用清单 (Apply).
2. Click 选择 PDF (Choose PDF) or drop one ordinary PDF on each row. You may omit an item if it is optional in every group. The checklist determines page order, regardless of selection order.
3. Enter a prefix in 文件名前缀. Choose 逐份命名 (Name files individually) for custom names. Changing the prefix keeps the selected files. In rc.3, returning with the same prefix preserves individual edits. A new prefix rebuilds names from group titles. Successfully generating with a new prefix also clears old edits.
4. Review, generate and download each file. Open the latest copy and verify actual names, sizes, readability, page ranges, versions and signatures. Browsers may append `(1)` to repeated downloads. You submit the files yourself.

### When the requirements change

[See the revision screen](docs/images/revision.png) · [Check which page a single question mark removes](CONTRIBUTING.md)

Open the replacement in **the same tab**. With your own files or names, compare the codes with the latest notice and choose 应用并重选 (Apply and reselect). With only the default samples, a change may take effect immediately. Click 用模拟文件试跑 again. Clear materials and reselect for a new batch, even if the text is identical. Retry a failed import, or choose 继续使用原清单 only if the old list still applies.

| Fictional exercise | [First checklist](examples/competition.txt) | [Revised checklist](examples/competition-revised.txt) |
| --- | --- | --- |
| Checklist code | `3D6C9-1A173` | `F3FAE-53118` |
| Registration | Form → Enrollment → optional Award | Enrollment → Form → Award → Safety pledge |
| Eligibility review | Enrollment → Declaration | Enrollment → Declaration |
| Run the built-in samples once per list | SAMPLE 01, 02 and 02, 03 | SAMPLE 01, 02, 03, 04 and 01, 05 |

The code compares blank requirements only. It cannot verify recency, origin, batch or PDF contents. Check line by line if there is no code. Save each round separately as filenames can repeat. Retry or explicitly skip a failed optional selection. Identical bytes under different labels prompt a check before downloading, especially for anonymous and original versions.

### If you organize a group

Update the checklist and notice together. After editing a saved text file, check the revised text in the app, download a fresh blank checklist and copy the updated instructions. Share that pair together.

Edit the starter checklist. Give each output a heading in square brackets. Put one item per line and add `?` to optional items. English labels work too.

```text
[Registration]
Entry form
Enrollment
Award certificate?

[Eligibility review]
Enrollment
Declaration
```

- At least one item per group is required. Outputs default to `prefix-group.pdf`. All pages of each input are included in order. The app adds no cover, contents page or page numbers.
- Matching labels mean one shared file. If an item is required in one group and optional in another, selecting it includes it in both. Delete the entire line from a group that should omit it. Use different labels for distinct versions, such as “Original work” and “Anonymous work”. JiaQile does not redact content. The rc.3 sharing preview lists affected optional positions.
- Click 分享空白清单 (Share blank checklist), review the text, then 下载清单 .txt (Download). Only forward the plain text. **Anything you type into headings and labels will be shared.** Keep personal information out. Give recipients the current notice and deadline separately. Announce corrections and withdraw outdated lists.
- Optionally click 复制说明 before downloading. The note includes the steps, version guidance, project URL, number of outputs and available checklist code. It omits labels, selections, paths and prefixes. Attach the blank file yourself. Nothing is sent automatically. Clipboards may sync.
- **Recipients on rc.1** cannot import required items ending in a qualifier such as 【盖章】 or ［附页］. The rc.2 share dialog flags such lists and includes a version reminder in the suggested filename. Ask recipients to update. For compatibility, use parentheses for these suffixes in every group, review which items are shared and send the revised list and code.

## Limits and privacy

- Use trusted, ordinary PDFs only. Maximum 30 MiB per input, 80 MiB and 300 pages per batch, 8 outputs and 40 item occurrences per custom checklist. Repeated uses count each time. Your recipient may set lower limits.
- UTF-8 checklist, up to 16 KiB on import and 4096 characters of text. Headings, labels and prefixes are limited to 50 UTF-16 units. See the [format and architecture](docs/ARCHITECTURE.md).
- Required counts track selections. The merger checks readability and duplicates within each output. It rejects recognized encryption, signature markers, interactive forms, attachments and some actions. Retain your originals. Links, annotations, bookmarks, accessibility information and hidden content may persist or change.
- The app does not save your session. Editing, renaming, removing files or switching modes invalidates previous links. Switching modes or applying a different checklist clears selections. Clearing materials keeps the checklist and does not erase originals or downloads. Consider shared devices, cloud-synced folders and browser history. See [privacy and reporting](SECURITY.md).
- 历史练习 (Historical practice) compares two expired notices from [SWUFE, 2026 intake](https://yzcx.swufe.edu.cn/chaxun/yzb/tms/2026/02fs/01fszb/004cailiao.pdf) and [GUET, 2027 intake](https://www.guet.edu.cn/dept2/2026/0924/c948a160260/page.htm). Use fictional material only. Conditional rules and manual checks are retained for practice. The universities are unaffiliated. Their sites open only when you follow a source link.

## Development

Use Node.js 22.2 or newer. Run `node --test` without installing any packages. To reproduce the browser checks and builds, see [release verification](docs/RELEASING.md). [Validation results](docs/VALIDATION.md) separate local checks from untested environments.

[Contribution guide](CONTRIBUTING.md) · [Research](docs/RESEARCH.md) · [Pilot and maintenance](docs/PILOT.md) · [Changelog](CHANGELOG.md)

Code is [MIT licensed](LICENSE). See [third-party notices](vendor/THIRD-PARTY-NOTICES.txt). The source notices remain the property of their respective owners.
