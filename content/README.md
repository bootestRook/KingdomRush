# Runtime Content

这里保存运行时权威 JSON。新增内容类型时先在 `src/content/schemas` 定义并复用 Schema，再接入校验脚本。

策划 XLSX 是可编辑镜像，不由游戏直接读取。修改 XLSX 后同步对应 JSON，并执行：

```powershell
npm run validate:data
```

当前内容包与字段说明见 `docs/requirements/README.md` 和 `docs/requirements/03-content-contracts.md`。
