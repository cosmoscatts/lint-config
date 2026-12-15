# Changelog

## 0.1.2 · 2026-12-15

- Default to double quotes in CSS, PostCSS, SCSS, Less and Vue style blocks.

## 0.1.1 · 2026-12-15

- Grouped path-alias imports (`~/`, `@/`) ahead of relative imports (`../`, `./`).
- Ignored missing explicit `autoImports` declaration files before initial build generation.
- Added default `ignoreFiles` (`dist`, `build`, `coverage`, `playwright-report`, `.nuxt`, `.output`), custom override support, and Vue `<style lang="scss|less">` rule compatibility to the Stylelint preset.
- Skipped adding `stylelint` in `cosmos-lint init --node`, marked `stylelint` optional in `peerDependenciesMeta`, and wrote caret ranges (`^`) for `@cosmoscatts/lint-config`.

## 0.1.0 · 2026-12-15

- Added ESLint flat config for Vue 3.5, TypeScript and JavaScript with optional UnoCSS sorting.
- Added Stylelint checks and grouped declaration ordering for CSS, SCSS, Less and Vue.
- Added a project initializer with dry runs, JSONC merging and VS Code save actions.
