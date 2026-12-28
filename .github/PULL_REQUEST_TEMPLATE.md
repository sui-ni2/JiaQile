## 用户影响 · User impact

描述实际问题、预期行为与这次改动。Describe the problem, expected behavior and changes.

## 验证 · Verification

- [ ] 只使用合成文件，不附个人数据。Synthetic inputs only, no private data.
- [ ] 说明 `node --test` 的结果或未运行的原因。Give test results or the reason for missing checks.
- [ ] 说明受影响的入口、实际浏览器和离线下载复核。List affected formats, browsers and offline download checks.
- [ ] 保留原件、禁用自动联网并核查分享范围。Preserve inputs and review network and export behavior.
- [ ] 同步适用文档，注明依赖来源和许可。Update affected docs and review dependency sources and licenses.

## 已知限制与回退 · Limitations and rollback

列出未覆盖环境、缺口和可逆方式。List untested environments, remaining risks and how to revert.
