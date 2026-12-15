#!/usr/bin/env node
import { applyEdits, modify, parse, type ParseError } from 'jsonc-parser'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

type Dict = Record<string, unknown>

function isObject(value: unknown): value is Dict {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function readJson(text: string, file: string): Dict {
  const errors: ParseError[] = []
  const data: unknown = parse(text, errors, { allowTrailingComma: true })
  if (errors.length || !isObject(data)) throw new Error(`Invalid JSON in ${file}`)
  return data
}

function read(file: string) {
  return existsSync(file)
    ? readFileSync(file, 'utf8')
    : '{}\n'
}

// 先生成完整变更，在写入前发现 JSON 错误，保留已有键与注释。
function plan(node: boolean, vue: boolean) {
  const changes = new Map<string, string>()
  function patch(file: string, defaults: Dict) {
    const before = read(file)
    const current = readJson(before, file)
    let after = before
    function set(path: (string | number)[], value: unknown) {
      after = applyEdits(after, modify(after, path, value, {
        formattingOptions: {
          insertSpaces: true,
          tabSize: 2,
          eol: before.includes('\r\n')
            ? '\r\n'
            : '\n',
        },
      }))
    }
    for (const [key, value] of Object.entries(defaults)) {
      const existing = current[key]
      if (existing === undefined) {
        set([key], value)
      } else if (Array.isArray(value) && Array.isArray(existing)) {
        const missing = value.filter(v => !existing.includes(v))
        for (const item of missing) set([key, -1], item)
      } else if (key === 'editor.codeActionsOnSave' && isObject(existing) && Array.isArray(value)) {
        for (const action of value) {
          if (!(action in existing)) set([key, action], 'explicit')
        }
      } else if (isObject(value) && isObject(existing)) {
        for (const [name, item] of Object.entries(value)) {
          if (!(name in existing)) set([key, name], item)
        }
      } else if (value !== existing) {
        console.warn(`Keep existing ${file}: ${key}`)
      }
    }
    if (after !== before) changes.set(file, after)
  }
  if (!existsSync('package.json')) throw new Error('Run init in a project with package.json.')
  const pkg = readJson(read('package.json'), 'package.json')
  const self = readJson(readFileSync(new URL('../package.json', import.meta.url), 'utf8'), 'package.json')
  const deps = {
    ...isObject(pkg.dependencies) && pkg.dependencies,
    ...isObject(pkg.devDependencies) && pkg.devDependencies,
  }
  const useVue = !node && (vue || 'vue' in deps || '@vitejs/plugin-vue' in deps)
  const useTs = useVue || 'typescript' in deps || existsSync('tsconfig.json')
  const lintStyle = 'stylelint "**/*.{css,scss,less,vue}" --allow-empty-input'
  const packages: Dict = {
    '@cosmoscatts/lint-config': `^${self.version}`,
    'eslint': '^10.0.0',
    ...node ? {} : { stylelint: '^16.26.1' },
  }
  for (const name of Object.keys(packages)) {
    if (name in deps) delete packages[name]
  }
  patch('package.json', {
    devDependencies: packages,
    scripts: {
      'lint': node
        ? 'eslint .'
        : 'eslint . && ' + lintStyle,
      'lint:fix': node
        ? 'eslint . --fix'
        : 'eslint . --fix && ' + lintStyle + ' --fix',
    },
  })
  function addConfig(type: string, contents: string) {
    const names = [type + '.config', '.' + type + 'rc'].flatMap(base => [
      '',
      '.js',
      '.cjs',
      '.mjs',
      '.ts',
      '.cts',
      '.mts',
      '.json',
      '.yaml',
      '.yml',
    ].map(ext => base + ext))
    if (names.some(existsSync) || type in pkg || type + 'Config' in pkg) {
      console.warn('Keep existing ' + type + ' config')
      return
    }
    changes.set(type + '.config.mjs', contents)
  }
  const options = { vue: useVue, typescript: useTs, unocss: !node && 'unocss' in deps }
  addConfig('eslint', `import cosmos from '@cosmoscatts/lint-config'\n\nexport default cosmos({ vue: ${options.vue}, typescript: ${options.typescript}, unocss: ${options.unocss} })\n`)
  if (!node) addConfig('stylelint', 'import stylelint from \'@cosmoscatts/lint-config/stylelint\'\n\nexport default stylelint()\n')
  patch('.vscode/settings.json', {
    'editor.formatOnSave': false,
    'editor.codeActionsOnSave': node
      ? ['source.fixAll.eslint']
      : ['source.fixAll.eslint', 'source.fixAll.stylelint'],
    'eslint.enable': true,
    'eslint.codeActionsOnSave.mode': 'all',
    'eslint.validate': [
      'javascript',
      'javascriptreact',
      'typescript',
      'typescriptreact',
      'json',
      'jsonc',
      'json5',
      'yaml',
      'toml',
      'markdown',
      ...node
        ? []
        : [
            'vue',
            'css',
            'postcss',
            'scss',
            'less',
            'html',
          ],
    ],
    ...node
      ? {}
      : {
          'stylelint.validate': ['css', 'scss', 'less', 'vue'],
        },
  })
  patch('.vscode/extensions.json', {
    recommendations: node
      ? ['dbaeumer.vscode-eslint']
      : ['dbaeumer.vscode-eslint', 'stylelint.vscode-stylelint'],
  })
  const manager = typeof pkg.packageManager === 'string'
    ? pkg.packageManager.split('@')[0]
    : undefined
  const pm = manager ?? (existsSync('pnpm-lock.yaml')
    ? 'pnpm'
    : existsSync('yarn.lock')
      ? 'yarn'
      : 'npm')
  return { changes, pm }
}

function main(args: string[]) {
  const usage = 'cosmos-lint init [--vue | --node] [--dry-run] [--no-install]'
  if (args.includes('--help')) {
    console.log(usage)
    return
  }
  if (args[0] !== 'init' || args.slice(1).some(arg => ![
    '--vue',
    '--node',
    '--dry-run',
    '--no-install',
  ].includes(arg)) || (args.includes('--vue') && args.includes('--node'))) throw new Error(usage)
  const { changes, pm } = plan(args.includes('--node'), args.includes('--vue'))
  const preview = args.includes('--dry-run')
  const install = !args.includes('--no-install') && changes.has('package.json')
  if (install && !['pnpm', 'npm', 'yarn'].includes(pm)) throw new Error('Use --no-install with this package manager.')
  for (const [file, contents] of changes) {
    console.log((preview ? 'Would update ' : 'Update ') + file)
    if (preview) continue
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, contents)
  }
  if (install) {
    console.log(pm + ' install')
    if (preview) return
    const result = spawnSync(pm, ['install'], { stdio: 'inherit', shell: process.platform === 'win32' })
    if (result.error) throw result.error
    if (result.status !== 0) throw new Error('Install failed. Retry ' + pm + ' install after resolving the error.')
  }
  if (!changes.size) console.log('No changes.')
}

try {
  main(process.argv.slice(2))
} catch (error) {
  console.error(error instanceof Error
    ? error.message
    : String(error))
  process.exitCode = 1
}
