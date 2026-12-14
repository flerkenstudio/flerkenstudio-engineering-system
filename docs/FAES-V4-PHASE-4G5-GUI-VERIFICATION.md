# FAES v4 — Phase 4G.5: Interactive Desktop GUI Verification

**Date:** 2026-12-14  
**Repository:** `D:\FAES-V4\munder-difflin` (`faes-v4-release-checkpoint`, `5b07fba204e19ea67cd6c2c8252681d70d21fd74`)  
**Packaged Executable:** `D:\FAES-V4\munder-difflin\dist\win-unpacked\Munder Difflin.exe`  
**Isolated Test User Data:** `D:\FAES-V4\test-data\faes-v4-gui-test`

---

## 1. Environment Blocker & Honesty Disclosure

Interactive Windows desktop GUI testing is **BLOCKED** from the Antigravity automation session:
1. Antigravity has no native Windows desktop GUI automation or desktop screenshot tool (its browser subagent only operates a webview on HTTP/web URLs, not native Electron desktop windows).
2. In this non-interactive automation session, launching `Munder Difflin.exe` yields `MainWindowHandle = 0` and `CloseMainWindow() = False` (as observed in Phase 4G.2), so a visible desktop window cannot be observed, resized, clicked, or screenshot-captured here.

Per Phase 4G.5 rules, no GUI results are fabricated. Only **Step 1** (creating the isolated test user-data directory) was executed; **Steps 2–8** are marked **BLOCKED** pending interactive execution by the user on the Windows desktop.

---

## 2. Test Summary

| Metric | Count |
|---|---:|
| Total test cases | 10 |
| Passed (`PASS`) | 1 (`GUI-01`: isolated test directory created) |
| Failed (`FAIL`) | 0 |
| Blocked (`BLOCKED`) | 9 (`GUI-02` through `GUI-10`, awaiting interactive desktop session) |
| Screenshots captured | 0 (blocked — no desktop screenshot capability in session) |

---

## 3. Test Matrix

| Test ID | Feature | Action | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| `GUI-01` | Isolated test data | Create `D:\FAES-V4\test-data\faes-v4-gui-test` | Directory exists and is empty | Created and verified (`TEST_DATA_DIR_EXISTS=True`, `PACKAGED_EXE_EXISTS=True`) | **PASS** |
| `GUI-02` | Desktop window & renderer | Launch packaged `.exe` with `--user-data-dir` in interactive Windows desktop; resize/maximize; inspect DevTools console | Main window visible, title/dimensions valid, renderer loads with no blank screen or startup crash | Not executable in non-interactive session (`MainWindowHandle=0`, no desktop input/screenshot tool) | **BLOCKED** |
| `GUI-03` | `SkillsTab` (46 skills + provenance) | Open Skills tab, inspect counts & provenance filters, open a skill | `17` Munder Difflin + `29` FAES (`46` total), FAES badges/filters work, skill content opens | Requires interactive desktop session | **BLOCKED** |
| `GUI-04` | `Settings` (FAES opt-in toggles) | Open Settings, verify Secret Guard & Verification Ledger are OFF by default, toggle, save, restart | Both OFF by default; toggles persist across restart; failed save does not overwrite saved state | Requires interactive desktop session | **BLOCKED** |
| `GUI-05` | `GitTab` (Verification Ledger) | Open disposable Git repo in GitTab; check gated action when OFF, enable in Settings, test valid & missing/invalid ledger | Action hidden/disabled when OFF; enabled when ON; valid ledger passes, missing/invalid fails clearly | Requires interactive desktop session | **BLOCKED** |
| `GUI-06` | Terminal integration | Open terminal at authorized folder; verify CWD; test exit | Terminal opens in authorized CWD, exits cleanly, app stays stable | Requires interactive desktop session | **BLOCKED** |
| `GUI-07` | Swarm Office & guard sync | Open Swarm Office, inspect agent UI/status, check guard event rendering/redaction/cleanup | UI renders, status visible, guard events bounded/redacted/deduped, cleared on exit/fresh start | Requires interactive desktop session (note: live provider tests without credentials remain `BLOCKED`/`NOT TESTED`) | **BLOCKED** |
| `GUI-08` | App lifecycle & persistence | Restart app with same `--user-data-dir`, verify settings & `harness.db` persistence, close window | Settings and DB persist; graceful shutdown leaves zero `Munder Difflin.exe` processes | Requires interactive desktop session | **BLOCKED** |
| `GUI-09` | Unauthorized path / terminal rejection | Attempt unauthorized terminal/path action via UI/IPC | Rejected cleanly without spawning or exposing files | Requires interactive desktop session | **BLOCKED** |
| `GUI-10` | Screenshots & console/main logs | Capture screenshots and check DevTools / `updater.log` | Clean logs, visual evidence archived | Requires interactive desktop session | **BLOCKED** |

---

## 4. Exact Manual Testing Instructions (For User)

Run these steps in your interactive Windows desktop session (never pointing at your production user data):

### Step 1 — Launch with isolated test data
Open PowerShell and run:
```powershell
& "D:\FAES-V4\munder-difflin\dist\win-unpacked\Munder Difflin.exe" --user-data-dir="D:\FAES-V4\test-data\faes-v4-gui-test"
```

### Step 2 — Verify desktop window & renderer
1. Confirm the main window opens visibly on screen (not blank, no startup error dialog).
2. Resize and maximize/restore the window; confirm layout adapts cleanly.
3. Open DevTools (`Ctrl+Shift+I` if enabled, or check logs under `D:\FAES-V4\test-data\faes-v4-gui-test`) and confirm no unexpected renderer errors.
4. Capture a screenshot of the main window.

### Step 3 — Verify `SkillsTab`
1. Navigate to **Skills**.
2. Verify all **46** skills appear (`17` Munder Difflin bundled + `29` canonical FAES bundled).
3. Test the provenance filter (All / FAES / Munder Difflin / User / Project) and verify FAES badges appear only on the 29 canonical FAES skills.
4. Click a FAES skill (e.g., `verified-engineering`) and confirm its `SKILL.md` content opens.
5. Capture a screenshot of `SkillsTab` filtered to FAES skills.

### Step 4 — Verify `Settings`
1. Open **Settings**.
2. Confirm **FAES Secret Guard** and **FAES Verification Ledger** are both **disabled (OFF)** by default in this fresh test profile.
3. Enable **FAES Verification Ledger**, save settings, and confirm save succeeds.

### Step 5 — Verify `GitTab` with a disposable Git repository
Create a disposable repo outside your real projects:
```powershell
$repo = "D:\FAES-V4\test-data\disposable-git-repo"
New-Item -ItemType Directory -Path $repo -Force | Out-Null
Set-Location $repo
git init
git config user.name "Test User"
git config user.email "test@example.com"
"hello" | Out-File -Encoding utf8 README.md
git add README.md
git commit -m "init"
```
1. Add/open `D:\FAES-V4\test-data\disposable-git-repo` in Munder Difflin and open **GitTab**.
2. Confirm repository status renders.
3. With **FAES Verification Ledger** OFF, confirm the **Verify Ledger** action is not shown/available.
4. Enable **FAES Verification Ledger** in Settings, return to **GitTab**, and confirm **Verify Ledger** appears.
5. Click **Verify Ledger** without a ledger file -> confirm a clear missing-ledger error is shown.
6. Capture a screenshot of `GitTab`.

### Step 6 — Verify terminal integration
1. Use the UI action to open a terminal at `D:\FAES-V4\test-data\disposable-git-repo`.
2. Confirm the terminal opens in that directory (`pwd` / `cd`).
3. Exit the terminal (`exit`) and confirm Munder Difflin remains stable.

### Step 7 — Verify Swarm Office
1. Open the **Swarm Office** view and confirm the office canvas and agent UI render without errors.
2. Note any provider-dependent live agent spawn tests as `BLOCKED` if no external provider credentials are configured in this test profile.

### Step 8 — Verify restart, persistence, and clean exit
1. Close Munder Difflin via the window close button (`X`).
2. Confirm no `Munder Difflin.exe` processes remain (`Get-Process "Munder Difflin" -ErrorAction SilentlyContinue`).
3. Relaunch with the same `--user-data-dir="D:\FAES-V4\test-data\faes-v4-gui-test"` and confirm your Settings toggles and `harness.db` state persisted.
4. Close the app again and confirm clean exit.
