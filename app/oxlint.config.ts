import nkzw from '@nkzw/oxlint-config'
import { defineConfig } from 'oxlint'

const { env } = nkzw
if (env === undefined) {
  throw new Error('@nkzw/oxlint-config is missing its env configuration')
}

export default defineConfig({
  extends: [nkzw],
  env,
  overrides: [
    {
      files: ['e2e/**/*.ts'],
      rules: {
        'no-console': 'off',
      },
    },
  ],
})
