# @cosmoscatts/lint-config

[English](README.md) · [npm](https://www.npmjs.com/package/@cosmoscatts/lint-config) · [更新记录](CHANGELOG.md)

基于 [@antfu/eslint-config](https://github.com/antfu/eslint-config) 的 ESLint 与 Stylelint 配置。面向 Vue 3.5、TypeScript 和 JavaScript 项目，使用两空格缩进、单引号和无分号风格。简短的提前返回保留在同一行，跨行分支补上大括号。导入按第三方库、内部模块、组件和样式分组，保留副作用导入之间的顺序。

## 快速开始

使用 Node 22.14 及以上的 22.x 版本，或 Node 24 及以上版本。在含有 package.json 的项目根目录执行以下命令。

```sh
pnpm dlx @cosmoscatts/lint-config init --dry-run
pnpm dlx @cosmoscatts/lint-config init
```

初始化工具识别 Vue、TypeScript 和 UnoCSS，补充开发依赖、检查脚本、VS Code 保存设置及扩展推荐。默认使用项目声明的 pnpm、npm 或 Yarn。现有配置文件、同名脚本、已有依赖版本和用户选项会保留。旧项目请检查已有版本及格式化设置，按需手动迁移。

| 参数           | 行为                             |
| -------------- | -------------------------------- |
| `--dry-run`    | 列出将修改的文件，不写入、不安装 |
| `--no-install` | 写入配置，跳过安装               |
| `--vue`        | 启用 Vue 与 TypeScript           |
| `--node`       | 跳过样式配置和样式检查脚本       |

VS Code 中启用 ESLint 和 Stylelint 扩展。手动保存会先执行 ESLint 修复，再执行 Stylelint 修复。避免同时启用其他保存格式化工具。可执行 `pnpm lint:fix` 批量整理。

## 手动接入

```sh
pnpm add -D @cosmoscatts/lint-config eslint@10 stylelint@^16.26.1
```

在 `eslint.config.mjs` 中引入主入口。也可以从 `@cosmoscatts/lint-config/eslint` 导入。

```js
import cosmos from '@cosmoscatts/lint-config'

export default cosmos()
```

在 `stylelint.config.mjs` 中引入样式配置。

```js
import stylelint from '@cosmoscatts/lint-config/stylelint'

export default stylelint()
```

默认启用 Vue 和 TypeScript。纯 JS 项目传入 `{ vue: false, typescript: false }`。通过 `{ unocss: true }` 开启原子类排序，通过 `{ test: true }` 开启 Vitest 规则。项目特殊规则可作为后续参数追加。手动接入时可参考本仓库的 [.vscode/settings.json](.vscode/settings.json)。

ESLint 负责脚本、模板、样式、HTML 和 Markdown 格式化，以及 JSON、YAML、TOML 规则。Stylelint 检查 CSS、SCSS、Less 和 Vue 样式，默认忽略常见构建与测试产物（`dist`、`build`、`coverage`、`playwright-report`），按定位、布局、盒模型、文字、外观、交互、动画等类别整理属性，同组保持原序，并可通过 `stylelint({ rules, ignoreFiles })` 追加项目配置。CSS、PostCSS、SCSS、Less 和 Vue 样式块默认使用双引号。

## 开发和发布

使用 `pnpm install --frozen-lockfile` 安装依赖，再执行 `pnpm check` 完成构建、检查和测试。仓库使用自身构建产物，首次使用前请先构建。工具包内部使用独立的 TypeScript 编译器版本。

后续如需通过 GitHub Actions 发布，先在 npm 为本仓库的 `release.yml` 配置可信发布。推送与包版本一致的标签，再以该标签手动运行发布工作流。

[MIT](LICENSE)

## 自动导入与组件名

默认读取项目根目录或 `src` 下的 `auto-imports.d.ts`，并对 TS、TSX 和 Vue 启用未声明变量检查。可用 `autoImports` 指定声明文件路径，传入 `false` 关闭识别。通过 `singleWordComponents` 允许特定组件名，例如 `cosmos({ singleWordComponents: ['Dashboard'] })`。
