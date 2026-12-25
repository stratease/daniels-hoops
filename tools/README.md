# Visual testing
`npm run dev` serves on http://localhost:5173 (hot reload is off on purpose, so parallel work never reloads a page mid test).

`tools/shot.mjs` takes screenshots. It uses a headless browser on CDP port 9333 when one is running. From WSL, Windows Edge
gives the real GPU (write the profile folder out in full with your Windows user name: WSL does not expand `%TEMP%`, and Edge then
opens your own everyday profile instead):

    "/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --remote-debugging-port=9333 --user-data-dir='C:\Users\YOU\AppData\Local\Temp\daniels-hoops-test-profile' --mute-audio --disable-extensions --disable-sync --no-first-run about:blank

Keep `--disable-extensions --disable-sync`: a new Edge profile can sign in by itself and pull in your extensions, which halved the measured frame rate.

Without it, set SOFTWARE=1 to use Playwright's Chromium in software: fine for layout, useless for frame rates. At most 3 pages run at once.
