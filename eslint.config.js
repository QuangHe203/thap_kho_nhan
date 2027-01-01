
import { fileURLToPath, URL } from 'node:url';
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // Global ignores
  {
    ignores: [
      '.githooks/**',
      '.github/**',
      '.husky/**',
      '.superpowers/**',
      '.vite/**',
      'dist/**',
      'docs/**',
      'build/**',
      'coverage/**',
      'node_modules/**',
      '.next/**',
      'SRS/**',
      '.worktrees/**',
    ],
  },

  eslint.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ['**/*.{ts,tsx}'],

    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json', './tsconfig.server.json', './tsconfig.test.json'],
        tsconfigRootDir: fileURLToPath(new URL('.', import.meta.url)),
      },
    },

    rules: {
      // ==========================================
      // TypeScript
      // ==========================================

      'no-undef': 'off',

      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],

      '@typescript-eslint/no-explicit-any': 'warn',

      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          prefer: 'type-imports',
          fixStyle: 'separate-type-imports',
        },
      ],

      '@typescript-eslint/no-non-null-assertion': 'warn',

      '@typescript-eslint/consistent-type-definitions': [
        'error',
        'interface',
      ],

      // ==========================================
      // Best Practices
      // ==========================================

      'eqeqeq': ['error', 'always'],

      'curly': ['error', 'all'],

      'no-var': 'error',

      'prefer-const': 'error',

      'no-console': ['warn', {
        allow: ['warn', 'error'],
      }],

      'no-alert': 'error',

      'no-debugger': 'error',

      'no-eval': 'error',

      'no-implied-eval': 'error',

      'no-new-wrappers': 'error',

      'no-throw-literal': 'off',

      // ==========================================
      // Code Quality
      // ==========================================

      'complexity': ['warn', 10],

      'max-depth': ['warn', 4],

      'max-lines-per-function': [
        'warn',
        {
          max: 80,
          skipBlankLines: true,
          skipComments: true,
        },
      ],

      'no-nested-ternary': 'error',

      'no-duplicate-imports': ['error', { allowSeparateTypeImports: true }],

      'no-constant-condition': 'error',

      'no-unreachable': 'error',

      'no-else-return': 'error',

      // ==========================================
      // Promise & Async
      // ==========================================

      'require-await': 'off',

      '@typescript-eslint/require-await': 'warn',

      '@typescript-eslint/no-floating-promises': 'off',

      // ==========================================
      // Error Prevention
      // ==========================================

      'no-unexpected-multiline': 'error',

      'no-unsafe-finally': 'error',

      'no-return-assign': 'error',

      'no-self-compare': 'error',

      'no-template-curly-in-string': 'error',
    },
  },
);
