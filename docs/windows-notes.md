# Paths with spaces

When running scripts or node from a folder name containing a space, vitest and other tools may fail to resolve paths correctly. The test creates a temp folder via path.join(os.tmpdir(),  cw test  + Date.now()) and copies the config folder into it, then calls loadV3Configs(tmp) which expects channel.id to be defined.

## npm drops flags after the script name (use  -- before them)

npm treats arguments after the script name as npm options, not passing them to the script. Use -- before any flags meant for the underlying tool (e.g., -- --dry for make.ts). This is a common npm gotcha that catches out many developers.

## PowerShell encoding

Saving files with PowerShell > or Out-File can write UTF-16 by default, which mangles characters like ˜ and -. Always use Set-Content -Encoding utf8 or an editor like VS Code. In fact, the real .gitignore was once overwritten with UTF-16 content, causing git to stop tracking it properly.
