import { parse } from 'jsonc-parser'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test as it } from 'node:test'

function fixture(t, manifest = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'lint-init-'))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  const file = name => join(cwd, name)
  const write = (name, text) => writeFileSync(file(name), text)
  const read = name => readFileSync(file(name), 'utf8')
  write('package.json', JSON.stringify(manifest))
  mkdirSync(file('.vscode'))
  const run = (...args) => spawnSync(process.execPath, [
    resolve('dist/cli.js'),
    'init',
    '--no-install',
    ...args,
  ], { cwd, encoding: 'utf8' })
  return { file, read, write, run }
}

it('预览不写入，初始化保留注释、脚本和历史设置，支持重复执行', (t) => {
  const { file, read, write, run } = fixture(t, {
    dependencies: { vue: '^3.5.0', unocss: '^66.0.0' },
    scripts: { lint: 'custom' },
  })
  write('.vscode/settings.json', '{\n// keep\n"eslint.validate":["html"],"editor.codeActionsOnSave":{"source.organizeImports":"never"},\n}')
  write('stylelint.config.cjs', 'module.exports = {}')
  assert.equal(run('--dry-run').status, 0)
  assert.ok(!existsSync(file('eslint.config.mjs')))
  const first = run()
  assert.equal(first.status, 0, first.stderr)
  assert.match(read('eslint.config.mjs'), /vue: true, typescript: true, unocss: true/)
  assert.ok(!existsSync(file('stylelint.config.mjs')))
  const manifest = JSON.parse(read('package.json'))
  assert.equal(manifest.scripts.lint, 'custom')
  assert.match(manifest.devDependencies['@cosmoscatts/lint-config'], /^\^/)
  assert.ok(manifest.devDependencies.stylelint)
  const settings = read('.vscode/settings.json')
  assert.match(settings, /keep/)
  assert.ok(parse(settings)['eslint.validate'].includes('css'))
  assert.equal(parse(settings)['editor.codeActionsOnSave']['source.fixAll.eslint'], 'explicit')
  assert.match(run().stdout, /No changes/)
  assert.equal(read('.vscode/settings.json'), settings)
})

it('Node 模式支持纯 JS，不生成样式配置且不写入 stylelint 依赖', (t) => {
  const { read, file, run } = fixture(t)
  assert.equal(run('--node').status, 0)
  assert.match(read('eslint.config.mjs'), /vue: false, typescript: false/)
  assert.ok(!existsSync(file('stylelint.config.mjs')))
  const manifest = JSON.parse(read('package.json'))
  assert.match(manifest.devDependencies['@cosmoscatts/lint-config'], /^\^/)
  assert.ok(manifest.devDependencies.eslint)
  assert.equal(manifest.devDependencies.stylelint, undefined)
})

it('无法解析已有配置时不写入部分文件', (t) => {
  const { read, write, run } = fixture(t)
  write('.vscode/settings.json', '{')
  assert.notEqual(run().status, 0)
  assert.equal(read('package.json'), '{}')
})
