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

it('保留样式副作用导入顺序，单独分组 Vue 组件', async () => {
  const input = 'import Card from \'./Card.vue\'\nimport { ref } from \'vue\'\nimport \'./z.css\'\nimport \'./a.css\'\nexport const card = ref(Card)\n'
  const output = await format('imports.ts', input)
  assert.ok(output.includes('from \'vue\'\n\nimport Card'))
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
