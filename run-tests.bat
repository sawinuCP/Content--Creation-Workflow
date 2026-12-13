@echo off
cd "C:\MIHA\Content  Creation Workflow"
node node_modules\vitest\vitest.mjs run --reporter=dot > docs\AUDIT_EVIDENCE\v2\01-test-output.txt
echo Done