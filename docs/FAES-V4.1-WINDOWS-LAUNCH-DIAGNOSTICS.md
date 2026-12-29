# FAES v4.1 — Windows Launch Diagnostics

## 1. Root Cause of Previous Exit Code `-2147483645` (`0x80000003`)
- **Command Tested**: `.\node_modules\electron\dist\electron.exe --version`
- **Inside Restricted Terminal Sandbox (`BypassSandbox: false`)**: Exited with `-2147483645` (`0x80000003` / `STATUS_BREAKPOINT`) before any main-process or renderer JavaScript executed.
- **Outside Sandbox (`BypassSandbox: true`, authorized Windows host)**:
  - `.\node_modules\electron\dist\electron.exe --version` → `v32.3.3` (exit code `0`).
  - `.\node_modules\electron\dist\electron.exe . --user-data-dir=<tempDir> --remote-debugging-port=9333` → Launched cleanly, stayed alive, loaded `window.cth` (`v0.6.0`), rendered dark theme (`data-cth-theme="dark"`), and initialized PixiJS WebGL canvas with **0 console errors** and **0 uncaught exceptions**.

## 2. Conclusion
No application-code or GUI-redesign defect caused the `-2147483645` exit code; it was strictly the restricted terminal sandbox blocking Electron's Chromium process initialization.
