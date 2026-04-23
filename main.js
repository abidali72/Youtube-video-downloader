const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const { downloadService } = require('./services/downloadService');
const fileManager = require('./utils/fileManager');
const validator = require('./utils/validator');

let mainWindow;

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    autoHideMenuBar: true,
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(async () => {
  await fileManager.init(); // ensure directories and yt-dlp exist
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC Handlers
ipcMain.handle('fetch-info', async (event, url) => {
  if (!validator.isValidYouTubeUrl(url)) {
    throw new Error('Invalid YouTube URL');
  }
  return downloadService.fetchInfo(url);
});

ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  return result.filePaths[0] || null;
});

ipcMain.on('start-download', (event, { url, formatId, outputPath }) => {
  downloadService.startDownload(url, formatId, outputPath, mainWindow);
});

ipcMain.on('pause-download', (event, downloadId) => {
  downloadService.pauseDownload(downloadId);
});

ipcMain.on('resume-download', (event, downloadId) => {
  downloadService.resumeDownload(downloadId);
});

ipcMain.on('cancel-download', (event, downloadId) => {
  downloadService.cancelDownload(downloadId);
});

ipcMain.handle('get-history', async () => {
  return fileManager.getHistory();
});

ipcMain.on('clear-history', () => {
  fileManager.clearHistory();
});
