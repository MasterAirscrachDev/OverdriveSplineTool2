import { app, BrowserWindow, ipcMain, dialog, Menu } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

// ============================================
// IPC Handlers (registered once at module level)
// ============================================

ipcMain.handle('show-open-dialog', async (_event, options) => {
  const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
  return dialog.showOpenDialog(win, options);
});

ipcMain.handle('show-save-dialog', async (_event, options) => {
  const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
  return dialog.showSaveDialog(win, options);
});

ipcMain.handle('read-file', async (_event, filePath: string) => {
  return fs.readFileSync(filePath);
});

ipcMain.handle('write-file', async (_event, filePath: string, data: string | Buffer) => {
  fs.writeFileSync(filePath, data);
  return true;
});

ipcMain.handle('load-prefabs', async () => {
  const prefabsPath = path.join(app.getPath('userData'), 'prefabs.json');
  if (!fs.existsSync(prefabsPath)) return null;
  return fs.readFileSync(prefabsPath, 'utf-8');
});

ipcMain.handle('save-prefabs', async (_event, data: string) => {
  const prefabsPath = path.join(app.getPath('userData'), 'prefabs.json');
  fs.writeFileSync(prefabsPath, data, 'utf-8');
  return true;
});

ipcMain.handle('export-pdf', async (_event, options: {
  filePath: string;
  svgContent: string;
  width: number;
  height: number;
  paperWidth: number;
  paperHeight: number;
  paperName: string;
}) => {
  try {
    const pdfWindow = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    // Create HTML with the SVG content.
    // Use CSS mm units so the @page size rule is respected by preferCSSPageSize.
    const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page {
      size: ${options.paperWidth}mm ${options.paperHeight}mm;
      margin: 0;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: white;
    }
    body {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: ${options.paperHeight}mm;
    }
  </style>
</head>
<body>
${options.svgContent}
</body>
</html>`;

    // Write to a temp file to avoid data URL length limits
    const tempDir = app.getPath('temp');
    const tempHtmlPath = path.join(tempDir, `overdrive-export-${Date.now()}.html`);
    fs.writeFileSync(tempHtmlPath, htmlContent, 'utf-8');

    // loadFile resolves once did-finish-load fires — no sleep needed
    await pdfWindow.loadFile(tempHtmlPath);

    const pdfData = await pdfWindow.webContents.printToPDF({
      preferCSSPageSize: true,
      printBackground: true,
      margins: { marginType: 'none' },
      scale: 1
    });

    fs.writeFileSync(options.filePath, pdfData);

    try { fs.unlinkSync(tempHtmlPath); } catch { /* ignore cleanup errors */ }

    pdfWindow.close();
    return { success: true };
  } catch (error) {
    console.error('PDF export failed:', error);
    return { success: false, error: String(error) };
  }
});

// ============================================
// Window Creation
// ============================================

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    icon: path.join(__dirname, '../public/icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../public/index.html'));

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
