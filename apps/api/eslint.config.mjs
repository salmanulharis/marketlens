import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist'] },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    // NestJS modules are often classes that hold only a decorator.
    rules: { '@typescript-eslint/no-extraneous-class': 'off' },
  },
);
