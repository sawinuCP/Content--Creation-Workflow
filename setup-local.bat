@echo off
title Content Creation Workflow — Local Setup & Run
cd /d "%~dp0"

echo.
echo ============================================================================
echo Content Creation Workflow — Local Setup & Run
echo ============================================================================

echo.
echo [ONE-TIME] (run these once, then comment out)
echo.
echo   npm install
echo   npm run build --workspaces --if-present
echo   npx tsx apps/local-api/src/cli.ts project doctor --download-models
echo   docker build -t content-workflow/remotion-renderer:4.0.548 containers/remotion-renderer
echo.
echo [RECURRING] (run every session)
echo.

:: Step 1: Check capabilities
call :step1

:: Step 2: Remotion spike
echo.
echo.
echo ============================================================================
echo Step 2: Opt-in 10s Remotion spike
echo ============================================================================
echo.
node scripts/spike-remotion.mjs
goto :eof

:: Step 3: Create project (uncomment if needed)
:step1
echo.
echo ============================================================================
echo Step 1: Check capabilities (Docker / MFA / Remotion status)
echo ============================================================================
echo.
npx tsx apps/local-api/src/cli.ts project doctor
goto :eof

:: Step 4: Create project (uncomment to use)
:: npx tsx apps/local-api/src/cli.ts project create --id myproject --title "My Video" --factual
:: goto :eof

:: Step 5: Produce video (uncomment to use)
:: npx tsx apps/local-api/src/cli.ts project produce --id myproject --mode preview
:: goto :eof

:: Step 6: Test suite
:: npx vitest run --reporter=dot
:: goto :eof

echo.
echo ============================================================================
echo Done. Your local Content Creation Workflow is ready.
echo ============================================================================
pause