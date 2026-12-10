// @ts-check
const eslint = require('@eslint/js');
const { defineConfig, globalIgnores } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = defineConfig([
  globalIgnores(['**/*.d.ts', 'dist/**', 'coverage/**', '.angular/**', 'cypress/**', 'node_modules/**']),
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended
    ],
    processor: angular.processInlineTemplates,
    rules: {
      // An empty arrow function is a normal no-op (ControlValueAccessor onChange/onTouched, spies, callbacks).
      '@angular-eslint/prefer-on-push-component-change-detection': 'off',
      '@typescript-eslint/no-empty-function': ['error', { allow: ['arrowFunctions'] }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_', ignoreRestSiblings: true }
      ]
    }
  },
  {
    // Specs mock and spy on untyped shapes; `any` there is reported but does not fail the lint.
    files: ['**/*.spec.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'warn' }
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      // `x != null` is the way to say "neither null nor undefined"
      '@angular-eslint/template/eqeqeq': ['error', { allowNullOrUndefined: true }]
    }
  }
]);
