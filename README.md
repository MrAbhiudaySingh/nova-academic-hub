# Nova Academic Hub

**Campus. Mail. Life. Synced.**

Nova is a Windows desktop app for students. It pulls your **Camu** attendance and timetable and your **Outlook** inbox into one dashboard, and can put live widgets straight onto your desktop.

- **Attendance:** subject-wise percentages for the current semester, and which subjects are below 75%
- **Today's schedule:** what's live now, what's next, what's done
- **Email hub:** your Outlook inbox, newest first, with urgent and academic mail flagged; star the ones you want to keep
- **Customisable home page:** add, remove, move and resize widgets
- **Desktop widgets:** clear glass tiles on your Windows desktop that stay up to date

> Nova is under active development. **New versions will keep coming**; see [Updates](#updates).

---

## Install

1. Go to the [**Releases**](https://github.com/MrAbhiudaySingh/nova-academic-hub/releases/latest) page.
2. Download **`Nova-Academic-Hub-Setup-x.y.z.exe`** (the newest version, under **Assets**).
3. Run it. Choose where to install, and it adds Desktop and Start Menu shortcuts.

**"Windows protected your PC"?** The installer isn't code-signed yet, so Windows SmartScreen warns about it. Click **More info → Run anyway**.

**Requirements:** Windows 10 or 11 (64-bit). Nothing else: Python and everything Nova needs are bundled.

---

## First-time setup

Open **Nova Academic Hub** from the Start Menu or Desktop.

### 1. Connect Camu (attendance & timetable)
1. Open **Settings** in the sidebar. Under **Camu Portal**, click **Open Camu Login Window & Connect**.
2. A sign-in window opens on the Camu student portal. Sign in the way you normally do. If your college uses **Sign in with Microsoft**, click it; a Microsoft sign-in popup opens.
3. Once your attendance page loads, Nova syncs it automatically and closes the window.

### 2. Connect Outlook (email)
1. In **Settings**, click **Sign in with Microsoft (Outlook / O365)**.
2. Sign in to your university or personal Microsoft account.
3. When your inbox appears, Nova reads the latest messages and closes the window.

**You don't sign in every time.** Nova keeps your Camu and Microsoft sign-ins between launches (each saved for 30 days). You'll only be asked again if a sign-in expires or you sign out on the website.

After that, Nova syncs Camu and Outlook **when it opens and every 30 minutes**. You can also press **Check Mail** in the Email hub, or the sync button (↻) in the top bar.

---

## Using Nova

### Home page widgets
Click **Customise** (top-right of the home page):

| To… | Do this |
|---|---|
| Move a widget | Drag it onto another widget's spot |
| Resize a widget | Drag the teal handle in its bottom-right corner |
| Remove a widget | Click **×** on it |
| Bring one back | **Add widget** → pick it |
| Start over | **Reset** |

Click **Done** when finished. Your layout is saved.

### Desktop widgets
1. On the home page, click **Desktop widgets**.
2. Switch on any widget (Attendance, Today's Schedule, Today's Focus, …). It appears on your desktop as a clear glass tile.
3. **Move it:** drag the thin strip along its top edge.
4. **Hover over it** to show **Open Nova** and **Remove**.

Desktop widgets refresh every minute and come back where you left them next time Nova starts. They stay on your desktop even if you close Nova's main window; Nova only quits when the main window **and** all widgets are closed.

### Email
- Newest mail is at the top; times show as "10:20 AM", "Yesterday" or "Mon".
- **★ Star** an email to keep it. Unstarred emails are cleared automatically after 24 hours.
- Filter by **Starred**, **Urgent**, **Exam**, **Assignment**, **Notice** or **Faculty**.

---

## Your data and privacy

- **Everything stays on your computer.** Nova has no servers of its own and no account.
- Your data lives in `%APPDATA%\Nova Academic Hub` (database, sign-ins, widget layout). Uninstalling or updating Nova doesn't delete it; delete that folder yourself to wipe it.
- Nova signs in to Camu and Outlook through its own built-in browser window. It never sees or stores your passwords.

---

## Updates

Nova is actively being improved, and **new versions will be released here**.

- **Get notified:** click **Watch → Custom → Releases** at the top of this page.
- **Update:** download the newest installer from [Releases](https://github.com/MrAbhiudaySingh/nova-academic-hub/releases) and run it. It replaces the old version, and **your data, sign-ins and widget layout are kept**.
- What changed in each version is listed in its release notes.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Could not connect to the local backend" | Close Nova completely and open it again. If another program is using port **8765**, close it. |
| Camu or Outlook shows old data | Press the sync button (↻) in the top bar. If your sign-in expired, reconnect from **Settings**. |
| A sign-in window stays open | Wait for your attendance page or inbox to finish loading; it closes on its own. |
| SmartScreen blocks the installer | **More info → Run anyway** (the installer isn't code-signed yet). |

Camu and Outlook sometimes change their websites. If syncing suddenly stops working, check [Releases](https://github.com/MrAbhiudaySingh/nova-academic-hub/releases) for an update, or [open an issue](https://github.com/MrAbhiudaySingh/nova-academic-hub/issues).

---

## Building from source

For developers. You need **Node.js 20+** and **Python 3.12+** on Windows.

```powershell
git clone https://github.com/MrAbhiudaySingh/nova-academic-hub.git
cd nova-academic-hub
npm install
npm --prefix frontend install
python -m venv backend\venv
backend\venv\Scripts\python -m pip install -r backend\requirements.txt
```

Run it:

```powershell
.\Launch_Nova_App.bat
```

Build the installer (output goes to `release\`):

```powershell
npm run dist
```

**Project layout**

| Folder | What's inside |
|---|---|
| `electron/` | Desktop app shell: windows, sign-in windows, Camu/Outlook sync, desktop widgets |
| `frontend/` | The interface (React + Vite + Tailwind) |
| `backend/` | Local API and database (Python + FastAPI + SQLite), served on `127.0.0.1:8765` |
| `build/` | App icon |

---

## License

[MIT](LICENSE): free to use, modify and share, with no warranty.
