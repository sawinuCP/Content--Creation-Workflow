# Windows notes

## Paths with spaces
Configs must load from a repo root whose path contains spaces. `scripts/windows-paths.test.ts` copies `config/` into a temp folder named with spaces and calls `loadV3Configs`.

## npm drops flags after the script name
Put `--` before flags meant for the script: `npm run make -- --dry`.

## PowerShell encoding
`>` and `Out-File` can write UTF-16 and mangle characters such as the minus sign and the not-equal sign. Use `Set-Content -Encoding utf8` or an editor. The real `.gitignore` was once overwritten with UTF-16; a test guards it.
