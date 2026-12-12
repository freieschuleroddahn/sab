/** @type { import("eslint").Linter.Config } */
module.exports = {
	root: true,
	extends: ['eslint:recommended', 'plugin:svelte/recommended', 'prettier'],
	parserOptions: {
		sourceType: 'module',
		ecmaVersion: 2020,
		extraFileExtensions: ['.svelte']
	},
	env: {
		browser: true,
		es2017: true,
		node: true
	},
	overrides: [
		{
			// Parse <script lang="ts"> blocks in Svelte components as TypeScript.
			files: ['*.svelte'],
			parser: 'svelte-eslint-parser',
			parserOptions: {
				parser: '@typescript-eslint/parser'
			}
		},
		{
			files: ['*.ts'],
			parser: '@typescript-eslint/parser',
			rules: {
				// TypeScript itself checks these; the core rules misread type declarations.
				'no-undef': 'off',
				'no-unused-vars': 'off'
			}
		},
		{
			// PocketBase JS migrations run in PocketBase's JSVM, which provides these globals.
			files: ['pocketbase/pb_migrations/**/*.js'],
			env: { browser: false, node: false },
			globals: {
				migrate: 'readonly',
				$app: 'readonly',
				$os: 'readonly',
				$filesystem: 'readonly',
				$security: 'readonly',
				$http: 'readonly',
				Record: 'readonly',
				Collection: 'readonly'
			},
			rules: {
				// The down migration receives `app` even when it does nothing.
				'no-unused-vars': ['error', { args: 'none' }]
			}
		}
	]
};
