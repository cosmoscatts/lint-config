import cosmos from '@cosmoscatts/lint-config'

export default cosmos({ vue: false }, {
  files: ['src/cli.ts'],
  rules: { 'no-console': 'off' },
})
