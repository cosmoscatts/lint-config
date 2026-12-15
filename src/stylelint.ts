import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { Config } from 'stylelint'

const require = createRequire(import.meta.url)

// 同组内保留书写顺序，避免翻转简写、长写和兼容声明的覆盖关系。
const PROPERTY_GROUPS = [
  'position inset top right bottom left z-index',
  'display flex flex-direction flex-wrap flex-flow flex-grow flex-shrink flex-basis order grid grid-template grid-template-columns grid-template-rows align-items align-content align-self justify-content justify-items justify-self gap row-gap column-gap',
  'box-sizing width min-width max-width height min-height max-height margin margin-left margin-right margin-top margin-bottom padding padding-left padding-right padding-top padding-bottom',
  'overflow overflow-x overflow-y visibility',
  'font font-size font-family font-weight font-style line-height text-align text-decoration white-space text-overflow color',
  'background background-color background-image background-position background-size border border-color border-width border-style border-radius outline box-shadow',
  'cursor pointer-events user-select',
  'transform transform-origin opacity',
  'transition transition-property transition-duration animation animation-name animation-duration',
]

const DEFAULT_IGNORE_FILES = [
  '**/dist/**',
  '**/build/**',
  '**/coverage/**',
  '**/playwright-report/**',
  '**/.nuxt/**',
  '**/.output/**',
]

function toArray<T>(value?: T | T[]): T[] {
  if (!value) return []
  return Array.isArray(value) ? value : [value]
}

export default function stylelint(overrides: Config = {}): Config {
  const {
    extends: extraExtends,
    plugins: extraPlugins,
    rules: extraRules,
    ignoreFiles: extraIgnoreFiles,
    overrides: extraOverrides,
    ...rest
  } = overrides

  return {
    ...rest,
    ignoreFiles: [
      ...DEFAULT_IGNORE_FILES,
      ...toArray(extraIgnoreFiles),
    ],
    extends: [
      require.resolve('stylelint-config-standard'),
      ...toArray(extraExtends),
    ],
    plugins: [
      require.resolve('stylelint-order'),
      ...toArray(extraPlugins),
    ],
    rules: {
      'selector-pseudo-class-no-unknown': [
        true,
        {
          ignorePseudoClasses: ['deep', 'global', 'slotted'],
        },
      ],
      'function-no-unknown': [
        true,
        {
          ignoreFunctions: ['v-bind'],
        },
      ],
      'order/properties-order': PROPERTY_GROUPS.map(group => ({
        properties: group.split(' '),
        order: 'flexible',
      })),
      ...extraRules,
    },
    overrides: [
      {
        files: ['**/*.scss'],
        extends: [
          require.resolve('stylelint-config-standard-scss'),
        ],
        customSyntax: require.resolve('postcss-scss'),
      },
      {
        files: ['**/*.less'],
        customSyntax: require.resolve('postcss-less'),
        plugins: [
          fileURLToPath(import.meta.resolve('stylelint-less')),
        ],
        rules: { 'at-rule-no-unknown': null, 'less/no-duplicate-variables': true, 'less/color-no-invalid-hex': true },
      },
      {
        files: ['**/*.vue'],
        customSyntax: require.resolve('postcss-html'),
        rules: {
          // Vue 单文件组件可能混用 CSS、SCSS 或 Less 样式块，放宽预处理语法的误报。
          'at-rule-no-unknown': null,
          'function-no-unknown': null,
          'annotation-no-unknown': [
            true,
            {
              ignoreAnnotations: ['default', 'global', 'optional'],
            },
          ],
        },
      },
      ...toArray(extraOverrides),
    ],
  }
}
