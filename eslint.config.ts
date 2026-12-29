// 설정은 최소로. 값이 나오는 곳은 Svelte 템플릿이다 — 미사용 `$props`, 룬 모드
// 반응성 실수, a11y. 그 셋은 eslint-plugin-svelte의 권장 설정이 이미 잡아준다.
//
// 하지 않는 것: 포맷팅 규칙(Prettier 안 씀) · 스타일 취향 규칙. 린터가 취향을
// 다투기 시작하면 신호가 잡음에 묻힌다.

import js from '@eslint/js'
import svelte from 'eslint-plugin-svelte'
import svelteParser from 'svelte-eslint-parser'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', '.wrangler/**', 'public/**'] },

  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...svelte.configs.recommended,

  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.es2021 },
    },
  },

  {
    files: ['**/*.svelte'],
    languageOptions: {
      parser: svelteParser,
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: ['.svelte'],
      },
    },
  },

  // 룬 모듈(`*.svelte.ts`)은 Svelte 파서가 아니라 TypeScript 파서가 읽는다.
  {
    files: ['**/*.svelte.ts', '**/*.svelte.js'],
    languageOptions: {
      parser: tseslint.parser,
    },
  },

  // 테스트 대역은 가짜 DOM·IndexedDB를 쓰므로 any를 허용한다. 프로덕션은 아니다.
  {
    files: ['**/*.test.ts', '**/*.harness.ts', '**/*.harness.*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },

  {
    files: [
      'scripts/**',
      '**/*.test.js',
      '**/*.test.ts',
      '*.config.js',
      '*.config.ts',
      'eslint.config.ts',
    ],
    languageOptions: { globals: { ...globals.node } },
  },

)
