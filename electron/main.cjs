const { app, BrowserWindow, ipcMain, session } = require("electron");
const path = require("path");
const http = require("http");
const fs = require("fs");
const { spawn } = require("child_process");

let mainWindow = null;
let backendProcess = null;

// One profile folder for both the installed app and `electron electron/main.cjs` runs, so sign-ins and data are shared
app.setName("Nova Academic Hub");
app.setPath("userData", path.join(app.getPath("appData"), "Nova Academic Hub"));
const NOVA_DATA_DIR = path.join(app.getPath("userData"), "data");

// One-time move from the old locations (pre-packaging builds ran as "Electron" and kept data in backend/data)
function migrateLegacyData() {
  const userData = app.getPath("userData");
  const legacyProfile = path.join(app.getPath("appData"), "Electron");
  try {
    for (const part of ["unified_hub", "camu_hub"]) {
      const from = path.join(legacyProfile, "Partitions", part);
      const to = path.join(userData, "Partitions", part);
      if (fs.existsSync(from) && !fs.existsSync(to)) fs.cpSync(from, to, { recursive: true });
    }
    // cookie encryption key lives here; without it the copied sign-ins can't be read
    const ls = path.join(legacyProfile, "Local State");
    if (fs.existsSync(ls) && !fs.existsSync(path.join(userData, "Local State"))) fs.copyFileSync(ls, path.join(userData, "Local State"));
    const legacyDb = path.join(__dirname, "..", "backend", "data");
    if (!app.isPackaged && fs.existsSync(path.join(legacyDb, "hub.db")) && !fs.existsSync(path.join(NOVA_DATA_DIR, "hub.db"))) {
      fs.mkdirSync(NOVA_DATA_DIR, { recursive: true });
      for (const f of ["hub.db", ".secret.key"]) {
        if (fs.existsSync(path.join(legacyDb, f))) fs.copyFileSync(path.join(legacyDb, f), path.join(NOVA_DATA_DIR, f));
      }
    }
  } catch (e) {
    console.error("[Migrate] could not copy old data:", e.message);
  }
}
migrateLegacyData();

// Disable Blink automation flags so Google and Cloudflare don't block embedded authentication
app.commandLine.appendSwitch("disable-blink-features", "AutomationControlled");
app.commandLine.appendSwitch("disable-features", "IsolateOrigins,site-per-process");

// High-performance GPU hardware acceleration & ultra-smooth scrolling
app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("enable-zero-copy");
app.commandLine.appendSwitch("ignore-gpu-blocklist");
app.commandLine.appendSwitch("enable-smooth-scrolling");

// Authentic Windows Microsoft Edge User-Agent
// Matches Electron's internal Chromium engine 1:1, preventing Google's "This browser or app may not be secure" header/DOM mismatch
const UNIFIED_BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36 Edg/133.0.0.0";

app.userAgentFallback = UNIFIED_BROWSER_USER_AGENT;

function findPythonExe() {
  const projectRoot = path.join(__dirname, "..");
  const candidates = [
    path.join(projectRoot, "backend", "venv", "Scripts", "python.exe"),
    path.join(projectRoot, "backend", ".venv", "Scripts", "python.exe"),
    path.join(projectRoot, "venv", "Scripts", "python.exe"),
  ];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return "python";
}

function checkBackendHealth() {
  return new Promise((resolve) => {
    const req = http.get("http://127.0.0.1:8765/api/health", (res) => {
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function ensureBackend() {
  const isHealthy = await checkBackendHealth();
  if (isHealthy) {
    console.log("[Backend] Already active and healthy on port 8765.");
    return true;
  }

  const projectRoot = path.join(__dirname, "..");
  const backendDir = path.join(projectRoot, "backend");
  const env = { ...process.env, NOVA_DATA_DIR };
  // Installed app: bundled PyInstaller exe in resources/backend. Source run: the project's Python venv.
  const bundledExe = path.join(process.resourcesPath, "backend", "nova-backend.exe");
  const [cmd, args, cwd] = app.isPackaged
    ? [bundledExe, ["8765"], path.dirname(bundledExe)]
    : [findPythonExe(), ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8765"], backendDir];

  console.log(`[Backend] Launching: ${cmd}`);
  try {
    backendProcess = spawn(cmd, args, {
      cwd,
      env,
      stdio: "pipe",
      shell: false, // Critical: shell: false avoids Windows cmd quoting errors with path spaces!
      windowsHide: true,
    });

    backendProcess.stdout.on("data", (data) => {
      const msg = data.toString().trim();
      if (msg) console.log(`[Backend stdout] ${msg}`);
    });

    backendProcess.stderr.on("data", (data) => {
      const msg = data.toString().trim();
      if (msg) console.log(`[Backend stderr] ${msg}`);
    });

    backendProcess.on("error", (err) => {
      console.error("[Backend process error]:", err);
    });

    backendProcess.on("close", (code) => {
      console.log(`[Backend process closed with code ${code}]`);
      backendProcess = null;
    });

    // Wait until backend reports healthy (polling every 300ms up to 15s)
    const startTime = Date.now();
    while (Date.now() - startTime < 15000) {
      await new Promise((r) => setTimeout(r, 300));
      if (await checkBackendHealth()) {
        console.log("[Backend] Server is online and verified!");
        return true;
      }
    }
    console.warn("[Backend] Backend warmup timeout reached, proceeding...");
    return false;
  } catch (e) {
    console.error("[Backend Spawn Error]:", e);
    return false;
  }
}

function cleanupBackend() {
  if (backendProcess && !backendProcess.killed) {
    try {
      console.log("[Backend] Shutting down spawned backend process...");
      if (process.platform === "win32") {
        spawn("taskkill", ["/pid", backendProcess.pid.toString(), "/f", "/t"], {
          stdio: "ignore",
          shell: false,
        });
      } else {
        backendProcess.kill();
      }
    } catch (e) {
      console.error("[Backend Cleanup Error]:", e);
    }
    backendProcess = null;
  }
}


// hash: e.g. "widget=attendance" for a desktop widget window
function loadAppContent(win, hash = "") {
  const devUrl = "http://127.0.0.1:5173";
  const distHtml = path.join(__dirname, "../frontend/dist/index.html");
  const fileOpts = hash ? { hash } : undefined;
  if (app.isPackaged) return win.loadFile(distHtml, fileOpts); // installed app never uses a dev server

  // Check if Vite dev server is responding
  const req = http.get(devUrl, (res) => {
    if (!win.isDestroyed()) win.loadURL(hash ? `${devUrl}/#${hash}` : devUrl);
  });

  req.on("error", () => {
    if (win.isDestroyed()) return;
    // Dev server not active, load compiled production bundle
    if (fs.existsSync(distHtml)) {
      win.loadFile(distHtml, fileOpts);
    } else {
      setTimeout(() => loadAppContent(win, hash), 1000);
    }
  });
}

function postToBackend(endpoint, payload) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(payload);
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: 8765,
        path: endpoint,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(data),
        },
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          try {
            resolve(JSON.parse(body));
          } catch {
            resolve({ success: res.statusCode < 400, body });
          }
        });
      }
    );
    req.on("error", reject);
    req.write(data);
    req.end();
  });
}

async function createWindow() {
  await ensureBackend();

  const hubSession = session.fromPartition("persist:unified_hub");
  hubSession.setUserAgent(UNIFIED_BROWSER_USER_AGENT);

  mainWindow = new BrowserWindow({
    width: 1420,
    height: 920,
    minWidth: 1040,
    minHeight: 700,
    backgroundColor: "#080d16",
    autoHideMenuBar: true,
    title: "Nova - Unified Academic Hub",
    // Source runs show the Nova logo in the taskbar; the installed exe already carries it
    icon: app.isPackaged ? undefined : path.join(__dirname, "..", "build", "icon.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      session: hubSession,
    },
  });

  loadAppContent(mainWindow);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  // The main window can be reopened from a desktop widget; start the background syncs only once
  if (syncTimersStarted) return;
  syncTimersStarted = true;

  // Trigger email sync & Camu background sync on app open
  setTimeout(() => {
    syncOutlookDataAutomatically().catch(() => {});
    syncCamuDataAutomatically().catch(() => {});
  }, 3500);

  // Automatically check emails and Camu ERP every 30 minutes while open
  setInterval(() => {
    syncOutlookDataAutomatically().catch(() => {});
    syncCamuDataAutomatically().catch(() => {});
  }, 30 * 60 * 1000);
}
let syncTimersStarted = false;

// -------------------------------------------------------------
// DESKTOP WIDGETS: one home-page widget per small frameless window, kept between launches
// -------------------------------------------------------------
const WIDGET_IDS = new Set([
  "kpi_emails", "kpi_classes", "kpi_alerts", "kpi_tasks", "schedule", "attendance",
  "focus", "emails", "deadlines", "quick_actions", "ask_nova", "quote",
]);
const widgetWindows = new Map(); // id -> BrowserWindow
let appQuitting = false;
const widgetStateFile = () => path.join(app.getPath("userData"), "desktop-widgets.json");

function readWidgetState() {
  try {
    return JSON.parse(fs.readFileSync(widgetStateFile(), "utf8").replace(/^﻿/, "")); // tolerate a BOM from hand edits
  } catch {
    return {};
  }
}

function saveWidgetState() {
  const state = {};
  for (const [id, w] of widgetWindows) {
    if (!w.isDestroyed()) state[id] = { bounds: w.getBounds() };
  }
  try {
    fs.writeFileSync(widgetStateFile(), JSON.stringify(state, null, 2));
  } catch (e) {
    console.error("[Widgets] could not save:", e.message);
  }
}

let saveTimer = null;
const saveWidgetStateSoon = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveWidgetState, 400);
};

function onSomeScreen(b) {
  const { screen } = require("electron");
  return screen.getAllDisplays().some(({ workArea: r }) =>
    b.x < r.x + r.width && b.x + b.width > r.x && b.y < r.y + r.height && b.y + b.height > r.y);
}

function openDesktopWidget(id, saved = {}) {
  if (!WIDGET_IDS.has(id)) return false;
  const existing = widgetWindows.get(id);
  if (existing && !existing.isDestroyed()) {
    existing.show();
    existing.focus();
    return true;
  }
  const { screen } = require("electron");
  const area = screen.getPrimaryDisplay().workArea;
  // Last position if it is still on a connected screen; otherwise stack near the top-right of the main screen
  const offset = widgetWindows.size * 24;
  const b = saved.bounds && onSomeScreen(saved.bounds)
    ? saved.bounds
    : { width: 360, height: 320, x: area.x + area.width - 380 - offset, y: area.y + 20 + offset };

  const win = new BrowserWindow({
    ...b,
    minWidth: 220,
    minHeight: 110,
    // Clear glass tile: an invisible window, the page draws the pane. Not in the taskbar. Not always-on-top: Windows closes topmost
    // frameless windows together with the main window.
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: true,
    skipTaskbar: true,
    backgroundColor: "#00000000",
    title: "Nova widget",
    icon: app.isPackaged ? undefined : path.join(__dirname, "..", "build", "icon.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      session: session.fromPartition("persist:unified_hub"),
    },
  });
  widgetWindows.set(id, win);
  loadAppContent(win, `widget=${id}`);
  win.on("moved", saveWidgetStateSoon);
  win.on("resized", saveWidgetStateSoon);
  win.on("closed", () => {
    widgetWindows.delete(id);
    if (!appQuitting) saveWidgetState(); // windows closed by quitting stay saved for next launch
  });
  saveWidgetState();
  return true;
}

function restoreDesktopWidgets() {
  for (const [id, saved] of Object.entries(readWidgetState())) openDesktopWidget(id, saved);
}

async function showMainWindow(tab) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    await createWindow();
    if (tab) {
      mainWindow.webContents.once("did-finish-load", () =>
        setTimeout(() => mainWindow && mainWindow.webContents.send("app:navigate", tab), 1500));
    }
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  if (tab) mainWindow.webContents.send("app:navigate", tab);
}

const isWidgetWindow = (w) => Boolean(w) && [...widgetWindows.values()].includes(w);

ipcMain.handle("widget:list-open", () => [...widgetWindows.keys()]);
ipcMain.handle("widget:close-id", (e, id) => {
  const w = widgetWindows.get(String(id));
  if (w && !w.isDestroyed()) w.close();
});
ipcMain.handle("widget:open", (e, id) => openDesktopWidget(String(id)));
ipcMain.handle("widget:close", (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (isWidgetWindow(w)) w.close();
});
const NAV_TABS = new Set(["home", "timetable", "attendance", "emails", "assignments", "exams", "bunk_lab", "command_center", "resources", "news", "ai_assistant", "settings"]);
ipcMain.handle("app:show-main", (e, tab) => showMainWindow(NAV_TABS.has(tab) ? tab : undefined));

// Camu / Microsoft keep sign-ins in session cookies, which Electron drops on exit (a browser would restore them).
// Re-save each one with a 30-day expiry so the user stays signed in between launches.
const PERSIST_COOKIE_DAYS = 30;
function keepSignInsAcrossRestarts(ses) {
  const persist = async (cookie) => {
    const host = (cookie.domain || "").replace(/^\./, "");
    if (!host) return;
    const details = {
      url: `${cookie.secure ? "https" : "http"}://${host}${cookie.path || "/"}`,
      name: cookie.name,
      value: cookie.value,
      path: cookie.path,
      secure: cookie.secure,
      httpOnly: cookie.httpOnly,
      sameSite: cookie.sameSite,
      expirationDate: Date.now() / 1000 + PERSIST_COOKIE_DAYS * 86400,
    };
    if (!cookie.hostOnly) details.domain = cookie.domain; // host-only (and __Host-) cookies must not get a domain
    await ses.cookies.set(details).catch(() => {});
  };
  ses.cookies.on("changed", (event, cookie, cause, removed) => {
    if (!removed && cookie.session) persist(cookie);
  });
  // Cookies created before this listener existed (e.g. sign-ins from this launch's earlier windows)
  ses.cookies.get({}).then((all) => all.filter((c) => c.session).forEach(persist)).catch(() => {});
}

app.whenReady().then(async () => {
  const hubSession = session.fromPartition("persist:unified_hub");

  // Keep all outbound headers and user agents completely authentic & unified
  hubSession.webRequest.onBeforeSendHeaders((details, callback) => {
    details.requestHeaders["User-Agent"] = UNIFIED_BROWSER_USER_AGENT;
    details.requestHeaders["sec-ch-ua"] =
      '"Not(A:Brand";v="99", "Microsoft Edge";v="133", "Chromium";v="133"';
    details.requestHeaders["sec-ch-ua-mobile"] = "?0";
    details.requestHeaders["sec-ch-ua-platform"] = '"Windows"';
    delete details.requestHeaders["sec-ch-ua-model"];
    delete details.requestHeaders["sec-ch-ua-platform-version"];
    callback({ cancel: false, requestHeaders: details.requestHeaders });
  });

  keepSignInsAcrossRestarts(hubSession);
  keepSignInsAcrossRestarts(session.fromPartition("persist:camu_hub"));

  await createWindow();
  restoreDesktopWidgets();

  app.on("activate", async () => {
    if (BrowserWindow.getAllWindows().length === 0) await createWindow();
  });
});

app.on("before-quit", () => {
  appQuitting = true;
  saveWidgetState();
  // Write sign-in cookies to disk now; Chromium otherwise flushes on a timer and can lose the newest ones
  session.fromPartition("persist:unified_hub").cookies.flushStore().catch(() => {});
  session.fromPartition("persist:camu_hub").cookies.flushStore().catch(() => {});
  cleanupBackend();
});

app.on("will-quit", () => {
  cleanupBackend();
});

app.on("window-all-closed", () => {
  cleanupBackend();
  if (process.platform !== "darwin") app.quit();
});

// -------------------------------------------------------------
// INTERNAL BROWSER AUTHENTICATION IPC HANDLERS
// -------------------------------------------------------------

// 1. GOOGLE SIGN-IN (for Gmail & Google services)
ipcMain.handle("auth:google-login", async () => {
  return new Promise((resolve) => {
    const hubSession = session.fromPartition("persist:unified_hub");

    const loginWin = new BrowserWindow({
      parent: mainWindow || undefined,
      modal: true,
      width: 520,
      height: 720,
      title: "Sign in with Google - Nova Academic Hub",
      autoHideMenuBar: true,
      backgroundColor: "#ffffff",
      webPreferences: {
        session: hubSession,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    loginWin.webContents.setUserAgent(UNIFIED_BROWSER_USER_AGENT);
    loginWin.webContents.setWindowOpenHandler(({ url }) => {
      loginWin.loadURL(url);
      return { action: "deny" };
    });

    loginWin.webContents.on("dom-ready", () => {
      loginWin.webContents.executeJavaScript(`
        try {
          Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
          delete navigator.__proto__.webdriver;
        } catch(e) {}
      `).catch(() => {});
    });

    // Navigate to Google Gmail sign in
    loginWin.loadURL(
      "https://accounts.google.com/ServiceLogin?service=mail&continue=https://mail.google.com/mail/",
      { userAgent: UNIFIED_BROWSER_USER_AGENT }
    );

    let completed = false;

    const checkLoginStatus = async (url) => {
      if (completed) return;

      // Detection: when redirected to Gmail or Google MyAccount
      if (
        url.startsWith("https://mail.google.com/") ||
        url.startsWith("https://myaccount.google.com/")
      ) {
        completed = true;
        try {
          // Extract cookies
          const cookies = await hubSession.cookies.get({ domain: ".google.com" });
          
          // Try to extract user email address from the page
          let detectedEmail = "";
          try {
            detectedEmail = await loginWin.webContents.executeJavaScript(`
              (() => {
                const el = document.querySelector("[aria-label*='@'], [data-email]");
                if (el) return el.getAttribute("data-email") || el.getAttribute("aria-label") || "";
                const title = document.title;
                const m = title.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/);
                return m ? m[0] : "";
              })()
            `);
          } catch (e) {
            console.error("Email extraction error:", e);
          }

          const emailToSave = detectedEmail || "user@gmail.com";

          // Save session to backend
          await postToBackend("/api/accounts/gmail/session", {
            username: emailToSave,
            cookies: cookies.map((c) => ({
              name: c.name,
              value: c.value,
              domain: c.domain,
              path: c.path,
              secure: c.secure,
              httpOnly: c.httpOnly,
            })),
          });

          loginWin.close();
          resolve({
            success: true,
            email: emailToSave,
            message: "Google account connected successfully!",
          });
        } catch (err) {
          loginWin.close();
          resolve({ success: false, message: err.message });
        }
      }
    };

    loginWin.webContents.on("did-navigate", (event, url) => checkLoginStatus(url));
    loginWin.webContents.on("did-navigate-in-page", (event, url) => checkLoginStatus(url));

    loginWin.on("closed", () => {
      if (!completed) {
        resolve({ success: false, message: "Google sign-in window was closed." });
      }
    });
  });
});

// -------------------------------------------------------------
// OUTLOOK & MICROSOFT 365 INBOX EXTRACTOR & AUTO-SYNC
// -------------------------------------------------------------
const OUTLOOK_EXTRACT_JS = `
  (() => {
    try {
      const list = [];
      // Current Outlook (outlook.cloud.microsoft): one [role=option][data-convid] per message
      let rows = Array.from(document.querySelectorAll("[role='option'][data-convid], div[data-convid]"));
      rows = rows.filter(el => !rows.some(o => o !== el && o.contains(el)));
      if (rows.length === 0) {
        // Older layouts: fall back to the smallest matching element
        const allRows = Array.from(document.querySelectorAll(
          "div[role='listitem'], div[role='option'], div[draggable='true'], [aria-label*='from:' i], [aria-label*='received' i]"
        ));
        rows = allRows.filter(el => !Array.from(el.children).some(child => allRows.includes(child)));
      }

      rows.forEach((el) => {
        if (list.length >= 35) return;
        const ariaLabel = el.getAttribute("aria-label") || "";
        const innerText = el.innerText || "";
        const fullText = (innerText + " " + ariaLabel).trim();
        if (!fullText || fullText.length < 10) return;

        // Extract attachments
        const attachIcon = el.querySelector(
          "[data-icon-name='Attach'], [data-icon-name='Paperclip'], [class*='ms-Icon--Attach'], [class*='paperclip' i], [aria-label*='attachment' i], [title*='attachment' i]"
        );
        const hasAttach = Boolean(attachIcon) || /has attachment|attachment|attached|\\.(pdf|docx|xlsx|zip|pptx)/i.test(fullText);
        let fileList = [];
        const chips = Array.from(el.querySelectorAll("[title*='.'], [aria-label*='.'], [class*='attachment' i]"));
        chips.forEach(ch => {
          const t = ch.getAttribute("title") || ch.getAttribute("aria-label") || ch.innerText || "";
          const m = t.match(/[a-zA-Z0-9_\\-\\(\\)\\. ]+\\.(pdf|docx|xlsx|pptx|zip|png|jpg|jpeg)/i);
          if (m && !fileList.includes(m[0].trim())) {
            fileList.push(m[0].trim());
          }
        });
        if (hasAttach && fileList.length === 0) {
          const matches = fullText.match(/[a-zA-Z0-9_\\-\\(\\)\\. ]+\\.(pdf|docx|xlsx|pptx|zip|png|jpg|jpeg)/gi);
          if (matches && matches.length > 0) {
            fileList = [...new Set(matches.map(m => m.trim()))].slice(0, 4);
          } else {
            fileList = ["Attachment"];
          }
        }

        // Clean out noise lines (avatar initials like "S", "RO", tokens like "Unread", "Select")
        const rawLines = innerText.split('\\n').map(p => p.trim()).filter(Boolean);
        const cleanLines = rawLines.filter(l => {
          if (!l) return false;
          if (/^(unread|read|flag|flagged|select|selected|pin|pinned|delete|archive|reply|reply all|forward)$/i.test(l)) return false;
          if (l.length <= 2) return false; // avatar initials / icon glyphs
          if (/^[\\uE000-\\uF8FF\\u2000-\\u206F]/.test(l) && l.length <= 2) return false;
          return true;
        });

        // Outlook row = sender, subject, time, preview, but the time line can sit anywhere after the sender
        const TIME_RE = /^(?:today|yesterday)?\\s*(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\\s*)?(?:\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?|[a-z]{3}\\s+\\d{1,2}(?:,?\\s+\\d{4})?)?\\s*(?:\\d{1,2}:\\d{2}\\s*(?:am|pm)?)?$/i;
        const isTime = (l) => l.length <= 24 && /\\d|today|yesterday|mon|tue|wed|thu|fri|sat|sun/i.test(l) && TIME_RE.test(l);
        const sender = cleanLines[0] || "";
        const rest = cleanLines.slice(1);
        const timeIdx = rest.findIndex(isTime);
        const timeStr = timeIdx >= 0 ? rest[timeIdx] : "";
        const textLines = rest.filter((_, i) => i !== timeIdx);
        const subject = textLines[0] || "";
        let snippet = textLines.slice(1).join(" ").substring(0, 250);
        if (!snippet) snippet = subject || ariaLabel.substring(0, 150);

        // Turn Outlook's short list time ("7:01 PM", "Yesterday", "Mon", "11/24", "Nov 24") into a real date
        const toIso = (s) => {
          const now = new Date();
          const d = new Date(now);
          d.setSeconds(0, 0);
          if (!s) return now.toISOString();
          const t = s.match(/(\\d{1,2}):(\\d{2})\\s*(am|pm)?/i);
          let h = 12, m = 0;
          if (t) {
            h = parseInt(t[1], 10) % 12 + (t[3] && t[3].toLowerCase() === 'pm' ? 12 : 0);
            if (!t[3]) h = parseInt(t[1], 10);
            m = parseInt(t[2], 10);
          }
          const slash = s.match(/(\\d{1,2})\\/(\\d{1,2})(?:\\/(\\d{2,4}))?/);
          const mon = s.match(/\\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?/i);
          const wd = s.match(/\\b(sun|mon|tue|wed|thu|fri|sat)/i);
          if (slash) {
            const y = slash[3] ? (slash[3].length === 2 ? 2000 + parseInt(slash[3], 10) : parseInt(slash[3], 10)) : now.getFullYear();
            d.setFullYear(y, parseInt(slash[1], 10) - 1, parseInt(slash[2], 10));
          } else if (mon) {
            const mi = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(mon[1].toLowerCase().slice(0, 3)) / 3;
            d.setFullYear(mon[3] ? parseInt(mon[3], 10) : now.getFullYear(), mi, parseInt(mon[2], 10));
          } else if (/yesterday/i.test(s)) {
            d.setDate(d.getDate() - 1);
          } else if (wd) {
            const target = ['sun','mon','tue','wed','thu','fri','sat'].indexOf(wd[1].toLowerCase());
            d.setDate(d.getDate() - (((d.getDay() - target) + 7) % 7 || 7));
          }
          if (t || slash || mon || wd || /yesterday/i.test(s)) d.setHours(h, m);
          const yearless = (slash && !slash[3]) || (mon && !mon[3]);
          if (d > now && yearless) d.setFullYear(d.getFullYear() - 1); // "Dec 30" seen in January
          return (d > now ? now : d).toISOString();
        };

        // Discard UI/folder buttons mistakenly captured
        if (/^(inbox|sent|drafts|deleted|junk|archive|new mail|search|to do|calendar)$/i.test(sender)) return;
        if (!sender || sender.length < 2) return;

        const isUrgent = /urgent|deadline|exam|important|attendance|cancel|quiz|schedule|hall ticket|rescheduled|ragging/i.test(subject + ' ' + snippet);

        // Stable id so each 30-min re-sync updates the same row instead of inserting a duplicate
        const convHost = el.closest('[data-convid]') || el.querySelector('[data-convid]');
        const key = (convHost && convHost.getAttribute('data-convid')) || (sender + '|' + subject + '|' + timeStr);
        let hash = 0;
        for (let i = 0; i < key.length; i++) hash = ((hash << 5) - hash + key.charCodeAt(i)) | 0;

        if (!list.some(item => item.subject === subject && item.sender_name === sender)) {
          list.push({
            id: 'ms_web_' + (hash >>> 0).toString(36),
            sender_name: sender,
            sender_email: '',
            subject: subject || "(No Subject)",
            snippet: snippet,
            received_at: toIso(timeStr),
            is_urgent: isUrgent ? 1 : 0,
            category: isUrgent ? 'Important' : 'General',
            is_read: 0,
            action_required: isUrgent ? 'Review Outlook academic notice' : '',
            has_attachments: hasAttach ? 1 : 0,
            attachments: fileList,
            is_starred: 0
          });
        }
      });
      return list;
    } catch(e) { return []; }
  })()
`;

async function syncOutlookDataAutomatically() {
  try {
    const hubSession = session.fromPartition("persist:unified_hub");
    const allCookies = (await hubSession.cookies.get({})).filter(c => /office|live\.com|microsoft|outlook/i.test(c.domain || ""));

    if (!allCookies || allCookies.length === 0) {
      return { success: false, message: "No stored Microsoft session cookies" };
    }

    const win = new BrowserWindow({
      show: false,
      width: 1300,
      height: 2400, // tall hidden window so the virtualised message list renders more rows
      webPreferences: {
        session: hubSession,
        contextIsolation: false,
      }
    });

    win.webContents.setUserAgent(UNIFIED_BROWSER_USER_AGENT);

    // Outlook now redirects outlook.office.com -> outlook.cloud.microsoft; poll until messages render (max ~25s)
    await win.loadURL("https://outlook.office.com/mail/").catch(() => {});
    let emails = [];
    for (let i = 0; i < 25 && !win.isDestroyed(); i++) {
      await new Promise(r => setTimeout(r, 1000));
      const currentUrl = win.webContents.getURL().toLowerCase();
      if (currentUrl.includes("login.microsoftonline.com") || currentUrl.includes("login.live.com")) {
        win.close();
        return { success: false, message: "Outlook session expired, please sign in via Vault." };
      }
      emails = await win.webContents.executeJavaScript(OUTLOOK_EXTRACT_JS).catch(() => []);
      if (emails.length > 0) break;
    }
    if (!win.isDestroyed()) win.close();

    if (emails && emails.length > 0) {
      await postToBackend("/api/accounts/outlook/session", {
        username: "Outlook User",
        cookies: allCookies.map(c => ({
          name: c.name,
          value: c.value,
          domain: c.domain,
          path: c.path,
          secure: c.secure,
          httpOnly: c.httpOnly,
        })),
        extra_params: { emails }
      });

      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("emails:synced", { count: emails.length });
      }

      return { success: true, count: emails.length };
    }

    return { success: true, count: 0 };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

// 2. MICROSOFT SIGN-IN (for Personal Outlook, Hotmail & University Office 365)
ipcMain.handle("auth:microsoft-login", async (event, loginHint) => {
  return new Promise((resolve) => {
    const hubSession = session.fromPartition("persist:unified_hub");

    const loginWin = new BrowserWindow({
      parent: mainWindow || undefined,
      modal: true,
      width: 600,
      height: 800,
      title: "Sign in with Microsoft (Outlook) - Nova Academic Hub",
      autoHideMenuBar: true,
      backgroundColor: "#ffffff",
      webPreferences: {
        session: hubSession,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    loginWin.webContents.setUserAgent(UNIFIED_BROWSER_USER_AGENT);
    loginWin.webContents.setWindowOpenHandler(({ url }) => {
      loginWin.loadURL(url);
      return { action: "deny" };
    });

    // Helper: Perform the email & session sync when inbox is genuinely loaded
    let completed = false;
    let syncAttempts = 0;

    const performSync = async (forceClose = false) => {
      if (completed || loginWin.isDestroyed()) return false;
      syncAttempts++;

      try {
        const liveCookies = await hubSession.cookies.get({ domain: ".live.com" });
        const officeCookies = await hubSession.cookies.get({ domain: ".office.com" });
        const msCookies = await hubSession.cookies.get({ domain: ".microsoft.com" });
        const allCookies = [...liveCookies, ...officeCookies, ...msCookies];

        // 1. Extract user email address from Outlook profile / header
        let detectedEmail = "";
        try {
          detectedEmail = await loginWin.webContents.executeJavaScript(`
            (() => {
              try {
                const btn = document.querySelector("#O365_MainLink_Me, [aria-label*='Account manager'], [aria-label*='@']");
                if (btn) {
                  const lbl = btn.getAttribute("aria-label") || btn.innerText || "";
                  const m = lbl.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/);
                  if (m) return m[0];
                }
                const text = document.body.innerText;
                const m2 = text.match(/[a-zA-Z0-9._%+-]+@(outlook|hotmail|live|msn)\\.com/i);
                if (m2) return m2[0];
                const m3 = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}/);
                return m3 ? m3[0] : "";
              } catch(e) { return ""; }
            })()
          `);
        } catch (e) {}

        const emailToSave = detectedEmail || (loginHint && loginHint.includes("@") ? loginHint : "Outlook User");

        // 2. Extract recent emails directly from the authenticated inbox DOM
        let extractedEmails = [];
        try {
          extractedEmails = await loginWin.webContents.executeJavaScript(OUTLOOK_EXTRACT_JS);
        } catch (e) {}

        // Update top banner in Outlook window
        try {
          await loginWin.webContents.executeJavaScript(`
            (() => {
              const statusEl = document.getElementById("nova-sync-status");
              const btn = document.getElementById("nova-sync-now-btn");
              if (statusEl) {
                if (${extractedEmails.length} > 0) {
                  statusEl.innerHTML = "<span style='color:#4ade80;font-weight:bold;'>✔ ${extractedEmails.length} messages found!</span>";
                  if (btn) {
                    btn.innerText = "Sync ${extractedEmails.length} Messages & Return →";
                    btn.style.backgroundColor = "#10b981";
                  }
                } else {
                  statusEl.innerHTML = "<span style='color:#fbbf24;'>⏳ Inbox loaded, rendering messages... (0 detected)</span>";
                }
              }
            })()
          `);
        } catch (e) {}

        // CRITICAL FIX: Do NOT auto-close if 0 emails extracted unless user explicitly pressed Sync Now!
        // Wait ~10s on the inbox for messages to render; after that the user is signed in either way (empty inbox)
        if (extractedEmails.length === 0 && !forceClose && syncAttempts < 5) {
          return false;
        }

        completed = true;

        await postToBackend("/api/accounts/outlook/session", {
          username: emailToSave,
          cookies: allCookies.map((c) => ({
            name: c.name,
            value: c.value,
            domain: c.domain,
            path: c.path,
            secure: c.secure,
            httpOnly: c.httpOnly,
          })),
          extra_params: {
            emails: extractedEmails,
          },
        });

        try {
          await loginWin.webContents.executeJavaScript(`
            (() => {
              const bar = document.getElementById("nova-sync-bar");
              if (bar) {
                bar.style.backgroundColor = "#064e3b";
                bar.innerHTML = "<div style='font-weight:bold;color:#a7f3d0;font-size:13px;padding:8px 16px;'>✅ Successfully synced ${extractedEmails.length} emails to Nova Hub! Closing...</div>";
              }
            })()
          `);
        } catch (e) {}

        setTimeout(() => {
          if (!loginWin.isDestroyed()) loginWin.close();
        }, 1200);

        resolve({
          success: true,
          email: emailToSave,
          message: `Outlook account connected (${emailToSave})! Synced ${extractedEmails.length} messages.`,
        });
        return true;
      } catch (err) {
        return false;
      }
    };

    // Helper: Inject floating Outlook sync banner
    const injectOutlookBar = () => {
      if (loginWin.isDestroyed()) return;
      loginWin.webContents.executeJavaScript(`
        try {
          Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
          delete navigator.__proto__.webdriver;

          const url = window.location.href.toLowerCase();
          const isOutlookMail = (url.includes("outlook.office.com") || url.includes("outlook.live.com") || url.includes("outlook.office365.com") || url.includes("outlook.cloud.microsoft")) && !url.includes("login.");
          if (isOutlookMail && !document.getElementById("nova-sync-bar") && document.body) {
            const bar = document.createElement("div");
            bar.id = "nova-sync-bar";
            bar.style.position = "fixed";
            bar.style.top = "0";
            bar.style.left = "0";
            bar.style.right = "0";
            bar.style.height = "42px";
            bar.style.zIndex = "2147483647";
            bar.style.backgroundColor = "#080d1a";
            bar.style.borderBottom = "2px solid #00a4ef";
            bar.style.display = "flex";
            bar.style.alignItems = "center";
            bar.style.justifyContent = "space-between";
            bar.style.padding = "0 16px";
            bar.style.fontFamily = "system-ui, sans-serif";
            bar.style.fontSize = "12px";
            bar.style.color = "#ffffff";
            bar.style.boxShadow = "0 4px 16px rgba(0,0,0,0.6)";
            bar.innerHTML = \`
              <div style="display:flex;align-items:center;gap:10px;">
                <span style="font-weight:bold;color:#00a4ef;letter-spacing:0.5px;">NOVA OUTLOOK CONNECTOR</span>
                <span id="nova-sync-status" style="color:#94a3b8;font-size:11px;">Inbox detected! Reading emails...</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <button id="nova-sync-now-btn" style="background:#00a4ef;color:#ffffff;border:none;padding:6px 14px;border-radius:6px;font-weight:bold;cursor:pointer;font-size:11px;box-shadow:0 0 10px rgba(0,164,239,0.4);">
                  Sync Inbox to Nova &rarr;
                </button>
              </div>
            \`;
            document.body.appendChild(bar);
            document.body.style.paddingTop = "42px";
            document.getElementById("nova-sync-now-btn").onclick = () => {
              console.log("NOVA_USER_CLICKED_SYNC");
            };
          }
        } catch(e) {}
      `).catch(() => {});
    };

    loginWin.webContents.on("dom-ready", injectOutlookBar);
    loginWin.webContents.on("did-finish-load", injectOutlookBar);
    loginWin.webContents.on("did-navigate", injectOutlookBar);
    loginWin.webContents.on("did-navigate-in-page", injectOutlookBar);

    // Listen to manual sync button click in DOM
    loginWin.webContents.on("console-message", (event, level, message) => {
      if (message.includes("NOVA_USER_CLICKED_SYNC")) {
        performSync(true);
      }
    });

    // Universal Microsoft sign-in URL: supports BOTH University/Work accounts (e.g. @university.edu) AND Personal Microsoft accounts!
    let msAuthUrl = "https://login.microsoftonline.com/common/oauth2/authorize?client_id=00000002-0000-0ff1-ce00-000000000000&redirect_uri=https%3A%2F%2Foutlook.office.com%2Fowa%2F&response_mode=form_post&response_type=code+id_token&scope=openid&msafed=1";
    if (loginHint && typeof loginHint === "string" && loginHint.includes("@") && !loginHint.includes("outlook_user") && !loginHint.includes("example")) {
      msAuthUrl += `&login_hint=${encodeURIComponent(loginHint.trim())}`;
    }
    loginWin.loadURL(msAuthUrl, { userAgent: UNIFIED_BROWSER_USER_AGENT });

    // Check periodically only when genuinely on an inbox page
    const checkInterval = setInterval(async () => {
      if (completed || loginWin.isDestroyed()) {
        clearInterval(checkInterval);
        return;
      }
      try {
        const currentUrl = loginWin.webContents.getURL().toLowerCase();
        // Never interrupt when user is entering credentials or doing 2FA on login portals
        if (
          currentUrl.includes("login.live.com") ||
          currentUrl.includes("login.microsoftonline.com") ||
          currentUrl.includes("login.windows.net") ||
          currentUrl.includes("oauth") ||
          currentUrl.includes("signin")
        ) {
          return;
        }

        // Inside the mailbox: inject bar and check for messages
        const isInboxPage = (
          currentUrl.includes("outlook.office.com") ||
          currentUrl.includes("outlook.live.com") ||
          currentUrl.includes("outlook.office365.com") ||
          currentUrl.includes("outlook.cloud.microsoft")
        ) && !currentUrl.includes("login.");

        if (isInboxPage) {
          injectOutlookBar();
          const synced = await performSync(false);
          if (synced) clearInterval(checkInterval);
        }
      } catch (e) {}
    }, 2000);

    loginWin.on("closed", () => {
      clearInterval(checkInterval);
      if (!completed) {
        resolve({ success: false, message: "Outlook sign-in window was closed." });
      }
    });
  });
});

// 3. CHATGPT WEB (using Google account / active session)
ipcMain.handle("auth:chatgpt-login", async () => {
  return new Promise((resolve) => {
    const hubSession = session.fromPartition("persist:unified_hub");

    const loginWin = new BrowserWindow({
      parent: mainWindow || undefined,
      modal: true,
      width: 580,
      height: 760,
      title: "Connect Web ChatGPT (Zero Cost) - Nova Academic Hub",
      autoHideMenuBar: true,
      backgroundColor: "#202123",
      webPreferences: {
        session: hubSession,
        contextIsolation: true,
      },
    });

    loginWin.webContents.setUserAgent(UNIFIED_BROWSER_USER_AGENT);
    loginWin.webContents.setWindowOpenHandler(({ url }) => {
      loginWin.loadURL(url);
      return { action: "deny" };
    });

    loginWin.webContents.on("dom-ready", () => {
      loginWin.webContents.executeJavaScript(`
        try {
          Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
          delete navigator.__proto__.webdriver;
        } catch(e) {}
      `).catch(() => {});
    });

    loginWin.loadURL("https://chatgpt.com/", { userAgent: UNIFIED_BROWSER_USER_AGENT });

    let completed = false;

    // Check for session cookies periodically
    const pollInterval = setInterval(async () => {
      if (completed || loginWin.isDestroyed()) {
        clearInterval(pollInterval);
        return;
      }
      try {
        const cookies = await hubSession.cookies.get({ domain: "chatgpt.com" });
        const sessionToken = cookies.find((c) =>
          c.name.includes("session-token") || c.name === "__Secure-next-auth.session-token"
        );

        if (sessionToken && sessionToken.value) {
          completed = true;
          clearInterval(pollInterval);

          await postToBackend("/api/accounts/chatgpt_web/session", {
            token: sessionToken.value,
            cookies: cookies.map((c) => ({
              name: c.name,
              value: c.value,
              domain: c.domain,
              path: c.path,
            })),
          });

          loginWin.close();
          resolve({
            success: true,
            message: "Free Web ChatGPT connected successfully!",
          });
        }
      } catch (err) {
        console.error("ChatGPT cookie polling error:", err);
      }
    }, 1500);

    loginWin.on("closed", () => {
      clearInterval(pollInterval);
      if (!completed) {
        resolve({ success: false, message: "ChatGPT connection window was closed." });
      }
    });
  });
});

// -------------------------------------------------------------
// CAMU ERP BACKGROUND & AUTOMATIC DATA SYNCHRONIZATION
// -------------------------------------------------------------

// Camu's attendance page fetches POST /api/Attendance/getDtaForStupage with the student's current
// semester IDs. Capture that request as the page sends it, replay it from the page (same cookies), and map
// subjectList. Returns null if the page never asked (e.g. signed out), so callers can fall back.
async function readCamuAttendanceApi(win, camuSession) {
  let req = null;
  camuSession.webRequest.onBeforeRequest({ urls: ["*://student.camu.in/api/Attendance/getDtaForStupage*"] }, (d, cb) => {
    try {
      if (!req && d.uploadData && d.uploadData[0] && d.uploadData[0].bytes) req = { url: d.url, body: d.uploadData[0].bytes.toString() };
    } catch (e) {}
    cb({});
  });
  try {
    await win.loadURL("https://student.camu.in/v2/attendance").catch(() => {});
    for (let i = 0; i < 20 && !req; i++) await new Promise(r => setTimeout(r, 1000));
    if (!req) return null;
    const text = await win.webContents.executeJavaScript(
      `fetch(${JSON.stringify(req.url)}, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: ${JSON.stringify(req.body)} }).then(r => r.text())`
    );
    return mapCamuSubjects(JSON.parse(text));
  } catch (e) {
    console.error("[AutoCamuSync] attendance feed error:", e.message);
    return null;
  } finally {
    camuSession.webRequest.onBeforeRequest(null);
  }
}

function mapCamuSubjects(resp) {
  const list = (resp && resp.output && resp.output.data && resp.output.data.subjectList) || [];
  return list
    .filter(s => s && s.SubjCd)
    .map(s => ({
      subject_name: String(s.SubjNm || s.SubjCd).replace(/[–—�]/g, "-").trim(),
      subject_code: String(s.SubjCd).trim(),
      attended_hours: Number(s.pnt ?? s.prsentCnt ?? 0),
      total_hours: Number(s.all ?? 0),
      percentage: Math.round(Number(s.p ?? s.OvrAllPrcntg ?? 0) * 100) / 100,
      min_req_percentage: 75.0,
    }));
}

async function syncCamuDataAutomatically() {
  try {
    const camuSession = session.fromPartition("persist:camu_hub");
    const cookies = await camuSession.cookies.get({});
    if (!cookies || cookies.length === 0) return { success: false, message: "No active Camu session" };

    const win = new BrowserWindow({
      show: false,
      webPreferences: {
        session: camuSession,
        contextIsolation: false,
      }
    });

    // 1. Attendance: read Camu's own data feed for the semester the portal has selected (loads the page too)
    const apiSubjects = await readCamuAttendanceApi(win, camuSession);

    const attData = await win.webContents.executeJavaScript(`
      (() => {
        const results = {
          studentName: "Student",
          institution: "My University",
          subjects: []
        };

        const nameEl = document.querySelector(".user-name, [class*='studentName'], [class*='profile-name']");
        if (nameEl && nameEl.innerText) results.studentName = nameEl.innerText.trim();

        const cards = Array.from(document.querySelectorAll("div, section, li")).filter(el => {
          const t = el.innerText || "";
          return /\\b\\d{1,3}%/.test(t) && /\\b\\d+\\/\\d+\\s+Attended/i.test(t);
        });

        const leafCards = cards.filter(el => {
          return !Array.from(el.children).some(child => cards.includes(child));
        });

        leafCards.forEach(c => {
          const text = c.innerText.trim();
          const lines = text.split('\\n').map(s => s.trim()).filter(Boolean);
          const pctMatch = text.match(/(\\d{1,3})%/);
          const pct = pctMatch ? parseFloat(pctMatch[1]) : 0;
          const attMatch = text.match(/(\\d+)\\s*\\/\\s*(\\d+)\\s+Attended/i);
          const attended = attMatch ? parseInt(attMatch[1]) : 0;
          const total = attMatch ? parseInt(attMatch[2]) : 0;

          let subName = "";
          let subCode = "";
          for (const line of lines) {
            if (line.includes("%") || /attended/i.test(line) || /can miss/i.test(line)) continue;
            if (/^[0-9A-Z]{6,12}$/.test(line)) {
              subCode = line;
            } else if (!subName && line.length > 3 && line !== "menu") {
              subName = line.replace(/[\\u2013\\u2014\\ufffd]/g, "-").trim();
            }
          }

          if (subName && subName !== "menu" && !results.subjects.some(s => s.subject_name === subName)) {
            results.subjects.push({
              subject_name: subName,
              subject_code: subCode || subName.substring(0, 8).toUpperCase(),
              attended_hours: attended,
              total_hours: total,
              percentage: pct,
              min_req_percentage: 75.0
            });
          }
        });
        return results;
      })()
    `);

    // The on-screen cards no longer render text the scraper can read; the feed is the source of truth when it answers
    if (apiSubjects && apiSubjects.length > 0) attData.subjects = apiSubjects;

    // 2. Scrape Timetable from https://student.camu.in/v2/timetable
    await win.loadURL("https://student.camu.in/v2/timetable");
    await new Promise(r => setTimeout(r, 4500));

    const ttData = await win.webContents.executeJavaScript(`
      (() => {
        const results = [];
        const cards = Array.from(document.querySelectorAll("div")).filter(el => {
          const t = el.innerText || "";
          return t.includes("Classroom") && /\\d{1,2}:\\d{2}\\s*(?:AM|PM)/i.test(t);
        });

        const leafCards = cards.filter(el => {
          return !Array.from(el.children).some(child => cards.includes(child));
        });

        const to24 = (tStr) => {
          const parts = tStr.trim().split(/[: ]/);
          let h = parseInt(parts[0]);
          const m = parts[1];
          const ampm = (parts[2] || "").toUpperCase();
          if (ampm === "PM" && h < 12) h += 12;
          if (ampm === "AM" && h === 12) h = 0;
          return (h < 10 ? "0" + h : "" + h) + ":" + m;
        };

        leafCards.forEach(c => {
          const text = c.innerText.trim();
          const timeMatch = text.match(/(\\d{1,2}:\\d{2}\\s*(?:AM|PM))\\s*-\\s*(\\d{1,2}:\\d{2}\\s*(?:AM|PM))/i);
          if (!timeMatch) return;

          const subjectMatch = text.match(/^(.+?)\\s*\\(\\s*([0-9A-Z]{6,12})\\s*\\)/m);
          const subName = (subjectMatch ? subjectMatch[1].trim() : "Class Lecture").replace(/[\\u2013\\u2014\\ufffd]/g, "-");
          const subCode = subjectMatch ? subjectMatch[2].trim() : "CRS";
          const roomMatch = text.match(/Classroom\\s+([A-Z0-9_-]+)/i);
          const room = roomMatch ? ("Room " + roomMatch[1].trim()) : "Classroom C-203";
          const facultyMatch = text.match(/\\(\\d+ min\\)(.+)/);
          const faculty = facultyMatch ? facultyMatch[1].trim() : "Course Faculty";
          const sTime = to24(timeMatch[1]);
          const eTime = to24(timeMatch[2]);

          if (!results.some(r => r.subject_code === subCode && r.start_time === sTime)) {
            results.push({
              day_of_week: new Date().getDay() === 0 ? 6 : new Date().getDay() - 1,
              subject_name: subName,
              subject_code: subCode,
              faculty_name: faculty,
              room: room,
              start_time: sTime,
              end_time: eTime
            });
          }
        });
        return results;
      })()
    `);

    win.destroy();

    if (attData.subjects.length > 0 || ttData.length > 0) {
      const studentName = attData.studentName || "Student";
      await postToBackend("/api/accounts/camu/session", {
        username: studentName,
        token: "camu_authenticated_session",
        cookies: cookies.map(c => ({
          name: c.name,
          value: c.value,
          domain: c.domain,
          path: c.path,
        })),
        extra_params: {
          portal_url: "https://student.camu.in/v2/attendance",
          student_name: studentName,
          institution: attData.institution || "My University",
          attendance: attData.subjects,
          timetable: ttData,
        }
      });

      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("camu:synced", {
          attendanceCount: attData.subjects.length,
          timetableCount: ttData.length
        });
      }

      console.log(`[AutoCamuSync] Synced ${attData.subjects.length} subjects & ${ttData.length} classes for ${studentName}`);
      return {
        success: true,
        message: `Synced ${attData.subjects.length} subjects & ${ttData.length} classes for ${studentName}`,
        attendanceCount: attData.subjects.length,
        timetableCount: ttData.length
      };
    }
    return { success: false, message: "No attendance or timetable cards detected yet." };
  } catch (err) {
    console.error("[AutoCamuSync Error]:", err);
    return { success: false, error: err.message };
  }
}

// 4. CAMU ERP PORTAL (1-Click Internal Browser Login & Live Card Ingestion)
ipcMain.handle("auth:camu-login", async (event, customUrl) => {
  return new Promise((resolve) => {
    const camuSession = session.fromPartition("persist:camu_hub");

    let targetUrl = (customUrl && typeof customUrl === "string" && customUrl.trim())
      ? customUrl.trim()
      : "https://student.camu.in/v2/attendance";

    if (targetUrl.includes("mycamu.co.in/#") || targetUrl.includes("/login") || targetUrl === "https://www.mycamu.co.in/") {
      targetUrl = "https://student.camu.in/v2/attendance";
    }

    const loginWin = new BrowserWindow({
      parent: mainWindow || undefined,
      modal: true,
      width: 1100,
      height: 900,
      title: "Camu Digital Campus ERP - Live Data Ingestion",
      autoHideMenuBar: true,
      backgroundColor: "#0f172a",
      webPreferences: {
        session: camuSession,
        contextIsolation: false,
        nodeIntegration: false,
      },
    });

    loginWin.webContents.setUserAgent(UNIFIED_BROWSER_USER_AGENT);
    // Camu's "Sign in with Microsoft" (MSAL loginPopup) opens about:blank, then drives that popup and
    // reads the result back through window.opener, so it must be a real child window, not a redirect.
    loginWin.webContents.setWindowOpenHandler(() => ({
      action: "allow",
      overrideBrowserWindowOptions: {
        parent: loginWin,
        width: 520,
        height: 680,
        autoHideMenuBar: true,
        title: "Sign in - Camu",
        webPreferences: { session: camuSession },
      },
    }));
    loginWin.webContents.on("did-create-window", (popup) => {
      popup.webContents.setUserAgent(UNIFIED_BROWSER_USER_AGENT);
    });

    loginWin.webContents.on("certificate-error", (e, url, err, cert, cb) => {
      e.preventDefault();
      cb(true);
    });

    let completed = false;

    const injectCamuBridge = () => {
      if (loginWin.isDestroyed()) return;
      loginWin.webContents.executeJavaScript(`
        (() => {
          try {
            window.__NOVA_SCRAPE_CAMU__ = () => {
              const results = {
                studentName: "Student",
                institution: "My University",
                attendance: [],
                timetable: []
              };

              const nameEl = document.querySelector(".user-name, [class*='studentName'], [class*='profile-name']");
              if (nameEl && nameEl.innerText) results.studentName = nameEl.innerText.trim();

              const cards = Array.from(document.querySelectorAll("div, section, li")).filter(el => {
                const t = el.innerText || "";
                return /\\b\\d{1,3}%/.test(t) && /\\b\\d+\\/\\d+\\s+Attended/i.test(t);
              });

              const leafCards = cards.filter(el => {
                return !Array.from(el.children).some(child => cards.includes(child));
              });

              leafCards.forEach(c => {
                const text = c.innerText.trim();
                const lines = text.split('\\n').map(s => s.trim()).filter(Boolean);
                const pctMatch = text.match(/(\\d{1,3})%/);
                const pct = pctMatch ? parseFloat(pctMatch[1]) : 0;
                const attMatch = text.match(/(\\d+)\\s*\\/\\s*(\\d+)\\s+Attended/i);
                const attended = attMatch ? parseInt(attMatch[1]) : 0;
                const total = attMatch ? parseInt(attMatch[2]) : 0;

                let subName = "";
                let subCode = "";
                for (const line of lines) {
                  if (line.includes("%") || /attended/i.test(line) || /can miss/i.test(line)) continue;
                  if (/^[0-9A-Z]{6,12}$/.test(line)) {
                    subCode = line;
                  } else if (!subName && line.length > 3 && line !== "menu") {
                    subName = line.replace(/[\\u2013\\u2014\\ufffd]/g, "-").trim();
                  }
                }

                if (subName && subName !== "menu" && !results.attendance.some(s => s.subject_name === subName)) {
                  results.attendance.push({
                    subject_name: subName,
                    subject_code: subCode || subName.substring(0, 8).toUpperCase(),
                    attended_hours: attended,
                    total_hours: total,
                    percentage: pct,
                    min_req_percentage: 75.0
                  });
                }
              });

              return results;
            };

            // Top banner
            if (!document.getElementById("nova-camu-bar") && document.body) {
              const bar = document.createElement("div");
              bar.id = "nova-camu-bar";
              bar.style.position = "fixed";
              bar.style.top = "0";
              bar.style.left = "0";
              bar.style.right = "0";
              bar.style.height = "46px";
              bar.style.zIndex = "2147483647";
              bar.style.backgroundColor = "#064e3b";
              bar.style.borderBottom = "2px solid #10b981";
              bar.style.display = "flex";
              bar.style.alignItems = "center";
              bar.style.justifyContent = "space-between";
              bar.style.padding = "0 16px";
              bar.style.fontFamily = "system-ui, sans-serif";
              bar.style.fontSize = "12px";
              bar.style.color = "#ffffff";
              bar.style.boxShadow = "0 4px 20px rgba(0,0,0,0.6)";

              bar.innerHTML = \`
                <div style="display:flex;align-items:center;gap:12px;">
                  <span style="font-weight:900;color:#10b981;letter-spacing:1px;font-size:12px;">NOVA &bull; CAMU ERP</span>
                  <span id="nova-camu-counts" style="background:#022c22;border:1px solid #059669;color:#a7f3d0;padding:3px 10px;border-radius:12px;font-weight:600;font-size:11px;">
                    Detecting attendance & schedule...
                  </span>
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <button id="nova-btn-sync" style="background:#10b981;color:#ffffff;border:none;padding:7px 16px;border-radius:8px;cursor:pointer;font-weight:bold;font-size:12px;box-shadow:0 0 12px rgba(16,185,129,0.5);">
                    🚀 Sync Live Data Now &rarr;
                  </button>
                </div>
              \`;

              document.body.appendChild(bar);
              document.body.style.paddingTop = "46px";

              const updateLiveBadge = () => {
                try {
                  const data = window.__NOVA_SCRAPE_CAMU__();
                  const badge = document.getElementById("nova-camu-counts");
                  if (badge) {
                    if (data.attendance.length > 0) {
                      badge.innerHTML = \`📚 \${data.attendance.length} Subjects Found\`;
                      badge.style.backgroundColor = "#047857";
                      badge.style.borderColor = "#34d399";
                    }
                  }
                } catch(e) {}
              };

              setInterval(updateLiveBadge, 1500);
              updateLiveBadge();

              document.getElementById("nova-btn-sync").onclick = () => {
                const data = window.__NOVA_SCRAPE_CAMU__();
                console.log("NOVA_CAMU_SYNC_DATA:" + JSON.stringify(data));
              };
            }
          } catch(e) {}
        })();
      `).catch(() => {});
    };

    loginWin.webContents.on("dom-ready", injectCamuBridge);
    loginWin.webContents.on("did-finish-load", injectCamuBridge);
    loginWin.webContents.on("did-navigate", injectCamuBridge);
    loginWin.webContents.on("did-navigate-in-page", injectCamuBridge);

    // Auto-sync detector: whenever user is on attendance page and subjects are detected, auto-sync!
    const autoDetector = setInterval(async () => {
      if (completed || loginWin.isDestroyed()) {
        clearInterval(autoDetector);
        return;
      }
      try {
        const url = loginWin.webContents.getURL().toLowerCase();
        if (url.includes("attendance")) {
          // Signed in = attendance page rendered its tabs and no password box (cards no longer expose text to scrape)
          const signedIn = await loginWin.webContents.executeJavaScript(`
            (() => {
              try {
                const t = document.body ? document.body.innerText : "";
                return !document.querySelector("input[type='password']") && /Subject-wise/i.test(t) && /Summary/i.test(t);
              } catch(e) { return false; }
            })()
          `);
          if (signedIn) {
            clearInterval(autoDetector);
            completed = true;
            // Trigger automatic sync
            const res = await syncCamuDataAutomatically();
            loginWin.close();
            resolve({
              success: true,
              message: `Camu synchronized! Successfully imported ${res.attendanceCount || 0} subjects & ${res.timetableCount || 0} timetable classes.`
            });
          }
        }
      } catch(e) {}
    }, 2000);

    loginWin.webContents.on("console-message", async (event, level, message) => {
      if (message.startsWith("NOVA_CAMU_SYNC_DATA:")) {
        if (completed) return;
        completed = true;
        clearInterval(autoDetector);
        const res = await syncCamuDataAutomatically();
        loginWin.close();
        resolve({
          success: true,
          message: `Camu synchronized! Successfully imported ${res.attendanceCount || 0} subjects & ${res.timetableCount || 0} classes.`
        });
      }
    });

    loginWin.loadURL(targetUrl, { userAgent: UNIFIED_BROWSER_USER_AGENT });

    loginWin.on("closed", () => {
      clearInterval(autoDetector);
      if (!completed) {
        resolve({ success: false, message: "Camu window was closed." });
      }
    });
  });
});

ipcMain.handle("auth:camu-quick-sync", async () => {
  return await syncCamuDataAutomatically();
});

ipcMain.handle("auth:camu-portal", (event, url) => {
  return syncCamuDataAutomatically();
});

ipcMain.handle("emails:sync", async () => {
  const outlookRes = await syncOutlookDataAutomatically().catch(() => ({}));
  const backendRes = await postToBackend("/api/emails/sync", {}).catch(() => ({}));
  return {
    success: true,
    outlookSynced: outlookRes?.count || 0,
    ...backendRes
  };
});
