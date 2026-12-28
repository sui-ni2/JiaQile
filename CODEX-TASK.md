# 开发重点 · Development priorities

保持应用可从本机直接打开，支持有序的多份 PDF、清单复用和独立核对。先读 [README](README.md)、[贡献指南](CONTRIBUTING.md)和[安全边界](SECURITY.md)。

1. 优先复现丢页、错序、版本混淆、错误命名或潜在隐私问题。只使用虚构材料。每个修复增加一个覆盖原始场景的回归用例。
2. 维护清单的可读性和向后兼容性。匿名件和原件要能独立命名。不要把已截止的历史练习变成现行要求。
3. 检查组织者能否用普通文字独立制表，接收人能否不依赖指导就完成操作。按照[试用说明](docs/PILOT.md)区分模拟、用户反馈和真实复用。没有证据时不要给出成功率。
4. 报告具体环境、限制和复现步骤。检查单文件、解压入口和两轮自助试用，按[发布指南](docs/RELEASING.md)复核原始下载。

Keep the application local and preserve file URL support. Reproduce failures with synthetic data. Prioritize incorrect output, privacy, clear instructions and compatibility. Run the offline checks and document limitations before proposing a release.
