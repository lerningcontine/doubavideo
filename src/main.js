const { app, BrowserWindow, shell, dialog, ipcMain } = require('electron');
const fs = require('fs');
const { pipeline } = require('stream/promises');
const path = require('path');
const { createServer } = require('./server');

let mainWindow = null;
let localServer = null;

async function createMainWindow() {
  localServer = await createServer();

  mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 920,
    minHeight: 660,
    title: '豆包视频提取器',
    backgroundColor: '#f4f6f8',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
      sandbox: true,
    },
  });

  mainWindow.removeMenu();
  mainWindow.loadURL(localServer.url);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(localServer.url)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });
}

app.whenReady().then(createMainWindow).catch((error) => {
  dialog.showErrorBox('启动失败', error.message || String(error));
  app.quit();
});

app.on('window-all-closed', () => {
  if (localServer) localServer.close();
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});

ipcMain.handle('download-video', async (event, downloadUrl) => {
  if (!localServer || !mainWindow) {
    return { ok: false, message: '程序服务尚未就绪，请稍后重试。' };
  }

  const targetUrl = new URL(downloadUrl, localServer.url).toString();
  if (!targetUrl.startsWith(localServer.url)) {
    return { ok: false, message: '下载地址无效。' };
  }

  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: '保存视频',
    defaultPath: path.join(app.getPath('downloads'), `doubao-video-${Date.now()}.mp4`),
    filters: [
      { name: 'MP4 视频', extensions: ['mp4'] },
      { name: '所有文件', extensions: ['*'] },
    ],
  });

  if (canceled || !filePath) {
    return { ok: false, canceled: true };
  }

  try {
    const response = await fetch(targetUrl, {
      headers: {
        accept: 'video/mp4,*/*',
      },
    });

    if (!response.ok || !response.body) {
      return { ok: false, message: `视频下载失败：HTTP ${response.status}` };
    }

    await pipeline(response.body, fs.createWriteStream(filePath));
    return { ok: true, filePath };
  } catch (error) {
    return { ok: false, message: error.message || '视频保存失败。' };
  }
});
