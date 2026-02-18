import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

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
      sandbox: false,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../public/index.html'));

  // Open DevTools in development
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
  
  // Handle file dialog requests
  ipcMain.handle('show-open-dialog', async (event, options) => {
    const result = await dialog.showOpenDialog(mainWindow, options);
    return result;
  });
  
  ipcMain.handle('show-save-dialog', async (event, options) => {
    const result = await dialog.showSaveDialog(mainWindow, options);
    return result;
  });
  
  // Handle PDF export
  ipcMain.handle('export-pdf', async (event, options: {
    filePath: string;
    svgContent: string;
    width: number;
    height: number;
    paperWidth: number;
    paperHeight: number;
    paperName: string;
  }) => {
    try {
      // Create a hidden window for PDF rendering
      const pdfWindow = new BrowserWindow({
        show: false,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true
        }
      });
      
      // Create HTML with the SVG content
      // Use CSS mm units and let the browser handle the conversion
      // The key is to use preferCSSPageSize so the @page size is respected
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
      
      // Write HTML to a temporary file to avoid data URL length limits
      const tempDir = app.getPath('temp');
      const tempHtmlPath = path.join(tempDir, `overdrive-export-${Date.now()}.html`);
      fs.writeFileSync(tempHtmlPath, htmlContent, 'utf-8');
      
      // Also save debug HTML next to the PDF for inspection
      const debugHtmlPath = options.filePath.replace('.pdf', '-debug.html');
      fs.writeFileSync(debugHtmlPath, htmlContent, 'utf-8');
      console.log('Debug HTML saved to:', debugHtmlPath);
      
      // Load the temp HTML file
      await pdfWindow.loadFile(tempHtmlPath);
      
      // Wait for content to render
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Generate PDF using printToPDF
      // Use preferCSSPageSize so CSS @page rules control the page dimensions
      const pdfData = await pdfWindow.webContents.printToPDF({
        preferCSSPageSize: true,
        printBackground: true,
        margins: {
          marginType: 'none'
        },
        scale: 1
      });
      
      // Write PDF to file
      fs.writeFileSync(options.filePath, pdfData);
      
      // Clean up temp file
      try {
        fs.unlinkSync(tempHtmlPath);
      } catch (e) {
        // Ignore cleanup errors
      }
      
      // Close the hidden window
      pdfWindow.close();
      
      return { success: true };
    } catch (error) {
      console.error('PDF export failed:', error);
      return { success: false, error: String(error) };
    }
  });
}

app.whenReady().then(() => {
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
