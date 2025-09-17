const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const keytar = require("keytar");

let mainWindow;
let authWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  mainWindow.loadFile("src/login.html");
}

app.whenReady().then(createWindow);

// Handle Google OAuth
ipcMain.on("open-auth-window", (event, url) => {
  if (authWindow) {
    authWindow.focus();
    return;
  }

  authWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  authWindow.loadURL(url);

  const handleCallback = (callbackUrl) => {
    // console.log("Callback URL:", callbackUrl);
    if (callbackUrl.startsWith("http://localhost")) {
      const urlObj = new URL(callbackUrl);
      const code = urlObj.searchParams.get("code");
      const error = urlObj.searchParams.get("error");

      if (error) {
        console.log("Callback Error:", error);
        mainWindow.webContents.send("oauth-error", error);
        if (authWindow) {
          authWindow.close();
        }
        return;
      }

      if (code) {
        mainWindow.webContents.send("oauth-callback", code);
        if (authWindow) {
          authWindow.close();
        }
      }
    }
  };

  // Listen for the redirect URL
  authWindow.webContents.on("will-redirect", (event, url) => {
    handleCallback(url);
  });

  authWindow.webContents.on("will-navigate", (event, url) => {
    handleCallback(url);
  });

  authWindow.on("closed", () => {
    authWindow = null;
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Keychain operations
ipcMain.handle("store-token", async (event, token) => {
  try {
    await keytar.setPassword("electron-key-chain", "google-auth", token);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-token", async () => {
  try {
    const token = await keytar.getPassword("electron-key-chain", "google-auth");
    return { success: true, token };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Navigation
ipcMain.on("navigate", (event, page) => {
  console.log(`Navigating to ${page}`);
  mainWindow.loadFile(`src/${page}.html`);
});
