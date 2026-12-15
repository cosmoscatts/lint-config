import cosmos from '@cosmoscatts/lint-config'
import config from '@cosmoscatts/lint-config/stylelint'
import { ESLint } from 'eslint'
import assert from 'node:assert/strict'
import { test as it } from 'node:test'
import stylelint from 'stylelint'

async function engine(options = {}) {
  return new ESLint({
    overrideConfigFile: true,
    overrideConfig: await cosmos(options),
    fix: true,
  })
}

const lint = engine()
async function format(filePath, code, eslint = lint) {
  const [result] = await (await eslint).lintText(code, { filePath })
  assert.deepEqual(result.messages, [])
  return result.output ?? code
}

it('JS 与 TS 保留单行返回和 1TBS 分支', async () => {
  const js = engine({ vue: false, typescript: false })
  assert.equal(await format('hello.js', 'export const text="ok";', js), 'export const text = \'ok\'\n')
  const output = await format('demo.ts', 'export function label(i:number){\nif(!i) return "";\nif(i===1)\n return "one";\nreturn "other";\n}')
  assert.match(output, /if \(!i\) return ''/)
  assert.ok(output.includes('if (i === 1) {\n    return \'one\'\n  }'))
  assert.equal(await format('demo.ts', output), output)
})

it('Vue 脚本、模板和样式可以一起修复', async () => {
  const output = await format('CardView.vue', '<script setup lang="ts">defineOptions({name:"CardView"});</script>\n<template><div>ok</div></template>\n<style scoped>.card{color:red}</style>')
  assert.ok(output.includes('defineOptions({ name: \'CardView\' })'))
  assert.ok(output.includes('<template>\n  <div>ok</div>'))
  assert.ok(output.includes('.card {\n  color: red;'))
  assert.equal(await format('CardView.vue', output), output)
})

it('独立样式和 Vue 样式统一使用双引号', async () => {
  const css = `[data-theme='dark']::before { content: 'dark'; }\n`
  for (const ext of ['css', 'postcss', 'scss', 'less']) {
    const file = 'theme.' + ext
    const output = await format(file, css)
    assert.ok(output.includes('[data-theme="dark"]'))
    assert.ok(output.includes('content: "dark";'))
    assert.equal(await format(file, output), output)
  }

  for (const lang of ['', ' lang="scss"', ' lang="less"']) {
    const source = `<script setup lang="ts">defineOptions({ name: "ThemeView" })</script>\n<template><div data-theme="dark" /></template>\n<style${lang}>\n${css}</style>\n`
    const output = await format('ThemeView.vue', source)
    assert.ok(output.includes('defineOptions({ name: \'ThemeView\' })'))
    assert.ok(output.includes('<div data-theme="dark"'))
    assert.ok(output.includes('[data-theme="dark"]'))
    assert.ok(output.includes('content: "dark";'))
    assert.equal(await format('ThemeView.vue', output), output)
  }
})

it('支持显式覆盖引号和禁用格式化', async () => {
  const css = '.card::before {\n  content: \'ok\';\n}\n'
  const custom = engine({ formatters: { css: true, prettierOptions: { singleQuote: true } } })
  assert.equal(await format('theme.css', css, custom), css)
  const disabled = await engine({ formatters: false })
  assert.equal(await disabled.calculateConfigForFile('theme.css'), undefined)
})

it('路径别名排在相对导入之前，保留样式副作用顺序，单独分组 Vue 组件', async () => {
  const input = [
    'import Card from \'./Card.vue\'',
    'import { local } from \'./local\'',
    'import { config } from \'~/config\'',
    'import { ref } from \'vue\'',
    'import \'./z.css\'',
    'import \'./a.css\'',
    'export const card = ref([Card, local, config])',
  ].join('\n') + '\n'
  const output = await format('imports.ts', input)
  assert.ok(output.includes('from \'vue\'\n\nimport { config } from \'~/config\'\n\nimport { local } from \'./local\'\n\nimport Card from \'./Card.vue\''))
  assert.ok(output.includes('import \'./z.css\'\nimport \'./a.css\''))
})

it('UnoCSS 可按需开启', async () => {
  const configured = await (await engine({ unocss: true })).calculateConfigForFile('CardView.vue')
  assert.ok(configured.rules['unocss/order'][0])
})

for (const [ext, input] of Object.entries({
  css: '.card{color:red;display:flex;margin:0;margin-left:2px}',
  scss: '$accent: red;\n.card{color:$accent;display:flex}',
  less: '@accent: red;\n.card{color:@accent;display:flex}',
  vue: '<script setup lang="ts">defineOptions({name:"CardView"})</script>\n<template><div /></template>\n<style scoped>\n.card :deep(.button){color:red;display:flex}\n</style>',
})) {
  it(ext + ' 支持属性分组且重复修复结果一致', async () => {
    const file = 'CardView.' + ext
    const code = await format(file, input)
    async function sort(value) {
      const result = await stylelint.lint({
        code: value,
        codeFilename: file,
        config: config(),
        fix: true,
      })
      assert.equal(result.errored, false, result.report)
      return result.code
    }
    const output = await sort(code)
    assert.match(output, /display:[\s\S]*color:/)
    if (ext === 'css') assert.match(output, /margin: 0;\s+margin-left: 2px;/)
    assert.equal(await sort(output), output)
  })
}

it('读取全局声明但仍检查未声明的名字，保留页面名例外', async () => {
  const eslint = await engine({ autoImports: 'tests/auto-imports.d.ts', singleWordComponents: ['Dashboard'] })
  const input = '<script setup lang="ts">\ndefineOptions({ name: \'Dashboard\' })\nuseMyStore()\nmissingStore()\n</script>\n'
  const [result] = await eslint.lintText(input, { filePath: 'Dashboard.vue' })
  assert.deepEqual(result.messages.map(message => message.ruleId), ['no-undef'])
  assert.match(result.messages[0].message, /missingStore/)
})

it('显式指定尚未生成的 autoImports 声明文件时不报错', async () => {
  const eslint = await engine({ autoImports: 'tests/not-generated-yet.d.ts' })
  const output = await format('demo.ts', 'export const ok = 1;\n', eslint)
  assert.equal(output, 'export const ok = 1\n')
})

it('Vue 样式块支持 SCSS 与 Less 语法，默认忽略构建产物并支持扩展配置', async () => {
  const vueScss = [
    '<script setup lang="ts">defineOptions({ name: \'ScssCard\' })</script>',
    '<template><div class="card" /></template>',
    '<style lang="scss" scoped>',
    '$accent: red !default;',
    '@mixin box { display: flex; }',
    '.card { @include box; color: $accent; position: relative; }',
    '</style>',
  ].join('\n')
  const vueLess = [
    '<script setup lang="ts">defineOptions({ name: \'LessCard\' })</script>',
    '<template><div class="card" /></template>',
    '<style lang="less" scoped>',
    '@accent: red;',
    '.card { color: @accent; display: flex; }',
    '</style>',
  ].join('\n')

  for (const [name, sample] of [['ScssCard.vue', vueScss], ['LessCard.vue', vueLess]]) {
    const code = await format(name, sample)
    const first = await stylelint.lint({ code, codeFilename: name, config: config(), fix: true })
    assert.equal(first.errored, false, first.report)
    const second = await stylelint.lint({ code: first.code, codeFilename: name, config: config(), fix: true })
    assert.equal(second.errored, false, second.report)
    assert.equal(second.code, first.code)
  }

  const ignoredDist = await stylelint.lint({
    code: '.a{color:red;display:flex}',
    codeFilename: 'dist/assets/app.css',
    config: config(),
  })
  assert.equal(ignoredDist.errored, false)
  assert.equal(ignoredDist.results[0].ignored, true)

  const custom = config({
    ignoreFiles: ['legacy/**'],
    rules: { 'color-named': 'never' },
  })
  assert.ok(custom.ignoreFiles.includes('**/dist/**'))
  assert.ok(custom.ignoreFiles.includes('legacy/**'))
  assert.equal(custom.rules['color-named'], 'never')
})
