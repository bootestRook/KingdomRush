# Content Rules

- 运行时内容必须通过 Zod 校验。
- ID 是稳定引用，不随显示名称变化。
- 不得为具体内容在 loader 或 Schema 中添加特例分支。
- `scripts/validate-content.ts` 与运行时必须复用同一 Schema。
- 生成文件不得手改；Schema 变更必须同步 `docs/data/content-pipeline.md`。
