# @cosmoscatts/lint-config

[简体中文](README.zh-CN.md) · [npm](https://www.npmjs.com/package/@cosmoscatts/lint-config) · [Changelog](CHANGELOG.md)

ESLint flat config and Stylelint presets for Vue 3.5, TypeScript and JavaScript. Built on [@antfu/eslint-config](https://github.com/antfu/eslint-config) with short guard clauses, same-line `else`, grouped imports and CSS property ordering.

## Quick start

Use Node 22.14+ on the 22.x line or Node 24+. Run from a project with a package.json.

```sh
pnpm dlx @cosmoscatts/lint-config init --dry-run
pnpm dlx @cosmoscatts/lint-config init
```

The CLI detects Vue, TypeScript and UnoCSS from the project, adds missing dev dependencies and scripts, and merges VS Code settings and extension recommendations. It uses pnpm, npm or Yarn. Existing config files, scripts and dependency versions are kept. Check for incompatible versions or conflicting settings if you already have a formatter. Use the manual setup below to migrate existing configs.

- `--vue` enables the Vue and TypeScript presets.
- `--node` skips the Stylelint config and style scripts.
- `--no-install` writes project files without running the package manager.
- `--dry-run` lists planned files without writing or installing anything.

In VS Code, enable the ESLint and Stylelint extensions. Saving runs ESLint fixes first, then Stylelint fixes. Disable competing formatters for these files. Run `pnpm lint:fix` to fix the whole project.

## Manual setup

```sh
pnpm add -D @cosmoscatts/lint-config eslint@10 stylelint@^16.26.1
```

Use this in `eslint.config.mjs`. The default export also lives at `@cosmoscatts/lint-config/eslint`.

```js
import cosmos from '@cosmoscatts/lint-config'

export default cosmos()
```

Use this in `stylelint.config.mjs`.

```js
import stylelint from '@cosmoscatts/lint-config/stylelint'

export default stylelint()
```

The default preset enables Vue and TypeScript. Pass `{ vue: false, typescript: false }` for plain JS. Enable UnoCSS with `{ unocss: true }` or Vitest with `{ test: true }`. Additional flat configs after the first argument can override individual rules. ESLint formats CSS, SCSS, Less, Vue styles, HTML and Markdown, and applies rules for JSON, YAML and TOML. Stylelint adds checks, ignores common build outputs (`dist`, `build`, `coverage`, `playwright-report`), sorts related declarations in CSS, SCSS, Less and Vue style blocks, and accepts optional overrides via `stylelint({ rules, ignoreFiles })`. CSS, PostCSS, SCSS, Less and Vue style blocks use double quotes by default. Keep side-effect imports in their intended order.

## Development

Run `pnpm install --frozen-lockfile` and `pnpm check`. Build before editing the config as this repository consumes its own compiled exports. The package keeps its tooling compiler separate from your application's TypeScript version.

For subsequent releases, register `release.yml` as a trusted publisher on npm for this repository. Push a version tag matching package.json, then manually dispatch the workflow for that tag. CI checks Node 22 and 24. No npm token is stored in the repository.

[MIT](LICENSE)

## Auto imports and component names

The preset reads `src/auto-imports.d.ts` or `auto-imports.d.ts` when present and enables undefined-variable checks in TS, TSX and Vue. Pass a custom path or `false` as `autoImports` to change this behavior. Allow specific single-word component names with `cosmos({ singleWordComponents: ['Dashboard'] })`.
