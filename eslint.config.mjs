import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
  {
    rules: {
      // Allow `any` in this project — scene data is deeply dynamic
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      // @ts-ignore is used intentionally in one place for Node fetch options
      '@typescript-eslint/ban-ts-comment': 'warn',
      // img elements are acceptable here (GLB thumbnails, WP media URLs)
      '@next/next/no-img-element': 'warn',
      // Allow setState in effects (seeding from async query data)
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
]);

export default eslintConfig;
