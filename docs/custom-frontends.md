# Custom Frontends on Desktop

Reference guide registered from the official T3 Code documentation:
[https://t3.codes/docs/custom-frontends](https://t3.codes/docs/custom-frontends) (`pingdotgg/t3code` `docs/user/custom-frontends.md`), adapted with practical notes for running **Hermes Captains** from a remote Linux build host on T3 Code Desktop.

> **Security warning:** Only use custom frontends from sources you trust. A custom frontend runs with your desktop app's permissions — it can read conversations, access connected environments, and run commands (including changes made later by agents or contributors).

## Switching frontends in T3 Code Desktop

1. Open **View → Use Custom Frontend…** (PT-BR: **Exibir → Usar interface personalizada…**).
   - On Windows and Linux, tap **Alt** first to reveal the native menu bar.
   - This menu exists **only in T3 Code Desktop (Electron)**, not in the web UI served by `t3 serve`.
2. Provide either a **build folder path** or a **development server root URL**.
3. Click **Trust and Use**. T3 Code saves this choice for that device.

Switching frontends reloads the window while keeping servers, running agents, connections, and preferences active. Save any unsent drafts first.

To revert at any time: **View → Restore Bundled Frontend** (PT-BR: **Exibir → Restaurar interface integrada**). The desktop app owns this menu, so it works even if the custom frontend renders blank or crashes.

---

## Option 1 — Built files (`dist/` folder) *(recommended for daily use)*

- Point T3 Code to the **absolute path** of the folder containing `index.html` (for example `C:\t3code-captains\dist` on Windows or `~/t3code-captains/dist` on Linux/macOS), or select it via **Browse…**.
- T3 Code watches the folder (`index.html` mtime/size and directory replacement) and reloads automatically whenever a new build lands.
- **Persistence:** approved once; works across app restarts with **no dev server or SSH tunnel running**. You only re-copy/rebuild when updating Hermes Captains.

When building on a remote Linux host for a Windows Desktop client:

```powershell
scp -r developer@<HOST_OR_TAILSCALE_IP>:/home/developer/t3code-captains/dist C:\t3code-captains\dist
```

*(Optionally, copy `theme/moonlight.json` and `theme/moonlight.png` once into `%USERPROFILE%\.t3\userdata\themes\` on Windows, or `~/.t3/userdata/themes/` on Linux/macOS.)*

---

## Option 2 — Live edits (`vp run dev:web` URL)

- Run `vp run dev:web` from the root of a compatible T3 Code checkout (`t3code-captains`). Do not start a backend.
- Paste the Vite **Local** root URL (without path, query string, or pairing code), e.g. `http://127.0.0.1:5733`.
- Requires T3 Code's Vite plugin (`desktopFrontendPlugin`), which signs responses with an **ML-DSA-44** key — plain HTTP servers or the backend `:3333` port will not work.
- React and CSS edits usually hot-reload without refreshing the whole window; edits outside components can trigger a full reload.

### What is one-time vs recurring in Option 2

| Step | One-time? | Details |
| --- | --- | --- |
| **Trust & Use approval** | **Yes** (per checkout) | The Vite plugin persists its ML-DSA-44 private key in `~/.t3/frontend-keys/<worktree-hash>.pem` (bound to path, `dev`, `ino`, and `birthtimeMs`). Restarting Vite keeps the same identity and Desktop reconnects automatically. Re-approval is only needed if the checkout is recreated, moved, or served from a new address. |
| **Moonlight theme files** | **Yes** | Copied once into `%USERPROFILE%\.t3\userdata\themes\` (or `~/.t3/userdata/themes/`). |
| **`vp run dev:web` + SSH tunnel / Tailscale** | **No** (must stay running) | Both the Vite server and the tunnel (or Tailscale `--share` HTTPS link) must be active while using the live-edit frontend. If the server is unreachable at startup, Desktop falls back to the bundled frontend until the dev server returns (keeping the saved entry in the **View** menu). |

### Connect over Tailscale or a LAN

- **Tailscale (preferred):** run `vp run dev:web --share` on the remote machine and paste the HTTPS root URL.
- **SSH tunnel:** keep `ssh -L 5733:127.0.0.1:5733 developer@<HOST_OR_TAILSCALE_IP>` open and paste `http://127.0.0.1:5733`.
- **Trusted LAN:** run `vp dev --host <LAN-IP>` from `apps/web` and use the **Network** address. Prefer HTTPS/Tailscale — plain HTTP exposes source code and HMR traffic to the network.
- Always compare the **fingerprint** shown by T3 Code against the one printed in the dev server terminal before approving. Cancel if they differ.

---

## Requirements for custom builds

When customizing or rebasing a build:

- Keep `index.html` at the root of the build folder and keep asset URLs relative to the origin (e.g. `/assets/app.js`). Desktop serves files under its `t3code://app` origin.
- Preserve desktop hash routing so reloading returns to the active thread.
- Leave `VITE_HTTP_URL` and `VITE_WS_URL` unset so the desktop bridge supplies the backend address.
- Check that the installed desktop app supports any new bridge methods before calling them.
- **T3 Connect sign-in:** Desktop preserves your sign-in across frontend switches. Without custom Clerk/relay env vars, the frontend inherits the public settings bundled with the desktop app (works for both `vp run dev:web` and `dist/`).

---

## Keeping your build aligned with T3 Code updates

Match the version shown in **About T3 Code** (e.g. `v0.1.18`):

1. Ensure `upstream` points to `https://github.com/pingdotgg/t3code.git` and run `git fetch upstream --tags`.
2. Rebase/port `src/patches/<version>.patch` onto the matching release tag `v<version>`.
3. Run `vp i` and verify `vp run check` / `effect-tsgo tsc --noEmit` and `captains.logic.test.ts`.
4. Rebuild (`vp build` in `apps/web` or `vp build --watch`) or restart `vp run dev:web`.

---

## Recovery & fallback

- **Menu recovery:** **View → Restore Bundled Frontend** clears the saved choice.
- **Missing build folder:** Desktop reloads when `index.html` reappears; load error and crash screens also offer **Use bundled frontend** and **Try again**.
- **Stopped dev server:** While running, the window keeps the last loaded page and reconnects automatically when the same checkout returns. If unavailable or identity-mismatched at startup, Desktop opens with the bundled frontend while retaining the saved source in the **View** menu.
