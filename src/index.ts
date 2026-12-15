import type { OptionsConfig, TypedFlatConfigItem } from '@antfu/eslint-config'
import antfu from '@antfu/eslint-config'
import type { Linter } from 'eslint'
import { existsSync, readFileSync } from 'node:fs'

// Vue 插件的 checkScriptSetup 选项尚未包含在 Antfu 生成的规则类型中。
const VUE_RULES: Linter.RulesRecord = {
  'vue/component-api-style': [
    'error',
    ['script-setup'],
  ],
  'vue/block-lang': [
    'error',
    {
      script: { lang: 'ts' },
    },
  ],
  'vue/require-name-property': [
    'error',
    { checkScriptSetup: true },
  ],
  'vue/component-name-in-template-casing': [
    'error',
    'PascalCase',
    { registeredComponentsOnly: true },
  ],
  'vue/custom-event-name-casing': ['error', 'kebab-case'],
  'vue/v-on-event-hyphenation': [
    'error',
    'always',
    { autofix: true },
  ],
  'vue/define-props-destructuring': [
    'error',
    { destructure: 'only-when-assigned' },
  ],
  'vue/prefer-use-template-ref': 'error',
  'vue/define-macros-order': 'off',
  'vue/singleline-html-element-content-newline': 'off',
  'vue/max-attributes-per-line': [
    'error',
    { singleline: 4, multiline: 1 },
  ],
}

export interface CosmosOptions extends Pick<OptionsConfig, 'formatters' | 'unocss' | 'isInEditor' | 'test'> {
  ignores?: string[]
  singleWordComponents?: string[]
  /** 默认检测 src 或项目根目录中的 unplugin-auto-import 声明。 */
  autoImports?: string | false
  vue?: boolean
  typescript?: boolean
  stylistic?: Pick<Exclude<OptionsConfig['stylistic'], boolean | undefined>, 'indent' | 'quotes' | 'semi' | 'braceStyle'>
}

function autoImportConfig(path: string | false | undefined): TypedFlatConfigItem {
  if (path === false) return {}
  const file = path ?? ['src/auto-imports.d.ts', 'auto-imports.d.ts'].find(item => existsSync(item))
  if (!file || !existsSync(file)) return {}
  const declarations = readFileSync(file, 'utf8')
  const globals: Record<string, 'readonly'> = {}
  for (const match of declarations.matchAll(/^[ \t]*const[ \t]+([\w$]+)\s*:/gm)) {
    globals[match[1]] = 'readonly'
  }
  return {
    name: 'cosmos/auto-imports',
    files: ['**/*.{ts,tsx,vue}'],
    languageOptions: { globals },
    rules: { 'no-undef': 'error' },
  }
}

/** 项目专有的全局变量、忽略项和规则例外可以通过后续 Flat Config 追加。 */
export default function cosmos(options: CosmosOptions = {}, ...overrides: TypedFlatConfigItem[]): ReturnType<typeof antfu> {
  const { vue = true, typescript = true, stylistic, singleWordComponents = [], autoImports, ignores = [], ...shared } = options
  const braceStyle = stylistic?.braceStyle ?? '1tbs'
  const config = antfu({
    typescript,
    vue,
    ignores: ['**/playwright-report/**', '**/test-results/**', '**/auto-imports.d.ts', '**/components.d.ts', ...ignores],
    pnpm: false,
    test: false,
    e18e: false,
    formatters: { css: true, html: true, markdown: true },
    ...shared,
    stylistic: {
      indent: 2,
      quotes: 'single',
      semi: false,
      ...stylistic,
      braceStyle,
    },
  }, {
    name: 'cosmos/code',
    files: ['**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx,vue}'],
    rules: {
      // 简短的提前返回留在同一行，跨行时补全大括号。
      'antfu/curly': 'off',
      'antfu/if-newline': 'off',
      'antfu/reasonable-newline': 'off',
      'curly': ['error', 'multi-line', 'consistent'],
      'style/brace-style': [
        'error',
        braceStyle,
        { allowSingleLine: false },
      ],
      // 保存时保留函数形式、模块导出顺序和错误类型。
      'antfu/top-level-function': 'off',
      'perfectionist/sort-exports': 'off',
      'perfectionist/sort-named-exports': 'off',
      'unicorn/prefer-type-error': 'off',
      'prefer-template': 'off',
      'node/prefer-global/buffer': 'off',
      'node/prefer-global/process': 'off',
      'import/consistent-type-specifier-style': 'off',
      'style/member-delimiter-style': [
        'error',
        {
          multiline: { delimiter: 'none' },
          singleline: { delimiter: 'semi', requireLast: false },
        },
      ],
      'no-debugger': 'error',
      'no-console': [
        'warn',
        {
          allow: ['warn', 'error'],
        },
      ],
      'perfectionist/sort-imports': [
        'error',
        {
          type: 'natural',
          internalPattern: ['^~/', '^@/'],
          customGroups: [
            { groupName: 'components', elementNamePattern: '\\.vue$' },
          ],
          groups: [
            ['builtin', 'external'],
            'internal',
            [
              'parent',
              'sibling',
              'index',
            ],
            'components',
            'style',
            'side-effect',
            'unknown',
          ],
          newlinesBetween: 1,
          newlinesInside: 0,
          sortSideEffects: false,
        },
      ],
    },
  }, typescript
    ? {
        name: 'cosmos/typescript',
        files: ['**/*.{ts,mts,cts,tsx,vue}'],
        rules: {
          'ts/no-explicit-any': 'error',
          'ts/method-signature-style': 'off',
          'ts/no-use-before-define': [
            'error',
            { functions: false, classes: false, variables: false },
          ],
          'ts/no-non-null-assertion': 'warn',
        },
      }
    : {}, vue
    ? {
        name: 'cosmos/vue',
        files: ['**/*.vue'],
        rules: { ...VUE_RULES, 'vue/multi-word-component-names': ['error', { ignores: singleWordComponents }] },
      }
    : {}, autoImportConfig(autoImports), ...overrides)

  if (typeof shared.formatters === 'object' && shared.formatters.prettierOptions?.singleQuote !== undefined) return config

  return config.onResolved(configs => configs.map((item) => {
    if (!item.name || !/^antfu\/formatter\/(?:css|scss|less)$/.test(item.name)) return item
    const rule = item.rules?.['format/prettier']
    if (!Array.isArray(rule) || !rule[1]) return item
    const [severity, prettierOptions] = rule
    return {
      ...item,
      rules: {
        ...item.rules,
        'format/prettier': [severity, { ...prettierOptions, singleQuote: false }],
      },
    }
  }))
}
