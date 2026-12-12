@echo off
setlocal
set FFMPEG="C:\ffmpeg\bin\ffmpeg.exe"
set AUDIT_DIR=C:\MIHA\Content Creation Workflow\docs\AUDIT_EVIDENCE

echo.
echo ===== ebur128 measurement with peak=true =====
echo.

:: Generate 1kHz test tone for 1 second
echo Generating 1kHz test tone...
call %FFMPEG% -f lavfi -i "sine=frequency=1000:duration=1" -ar 44100 -ac 1 -c:a pcm_s16le "%AUDIT_DIR%\v9\test-tone-1khz.wav" >nul

:: Measure with ebur128 peak=true, save raw output
echo.
echo Measuring 1kHz test tone with ebur128 peak=true (saved to file):
set CMDIN="%FFMPEG% -i "%AUDIT_DIR%\v9\test-tone-1khz.wav" -af ebur128=peak=true -f null - >"%AUDIT_DIR%\v9\ebur128-test-1khz.txt" 2^&1"
%CMDIN%
type "%AUDIT_DIR%\v9\ebur128-test-1khz.txt"

echo.
echo.
:: Generate silence
echo Generating silence test tone...
call %FFMPEG% -f lavfi -i "color=black:d=1" -ar 44100 -ac 1 -c:a pcm_s16le "%AUDIT_DIR%\v9\test-silence.wav" >nul

:: Measure silence
echo.
echo Measuring silence with ebur128 peak=true (saved to file):
set CMDIN2="%FFMPEG% -i "%AUDIT_DIR%\v9\test-silence.wav" -af ebur128=peak=true -f null - >"%AUDIT_DIR%\v9\ebur128-silence.txt" 2^&1"
%CMDIN2%
type "%AUDIT_DIR%\v9\ebur128-silence.txt"

echo.
echo ===== DONE =====