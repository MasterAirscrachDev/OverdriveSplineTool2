// Preload script for Electron
// This runs in the renderer process before the web page is loaded

import { contextBridge, ipcRenderer } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

// Expose filesystem API to renderer
contextBridge.exposeInMainWorld('electronAPI', {
  readFile: (filePath: string) => {
    try {
      return fs.readFileSync(filePath);
    } catch (error) {
      const err = error as Error;
      throw new Error(`Failed to read file: ${err.message}`);
    }
  },
  writeFile: (filePath: string, data: string | Buffer) => {
    try {
      fs.writeFileSync(filePath, data);
      return true;
    } catch (error) {
      const err = error as Error;
      throw new Error(`Failed to write file: ${err.message}`);
    }
  },
  basename: (filePath: string) => path.basename(filePath),
  extname: (filePath: string) => path.extname(filePath),
  dirname: (filePath: string) => path.dirname(filePath),
  join: (...paths: string[]) => path.join(...paths),
  showOpenDialog: async (options: any) => {
    return await ipcRenderer.invoke('show-open-dialog', options);
  },
  showSaveDialog: async (options: any) => {
    return await ipcRenderer.invoke('show-save-dialog', options);
  },
  exportPDF: async (options: {
    filePath: string;
    svgContent: string;
    width: number;
    height: number;
    paperWidth: number;
    paperHeight: number;
    paperName: string;
  }) => {
    return await ipcRenderer.invoke('export-pdf', options);
  }
});

window.addEventListener('DOMContentLoaded', () => {
  console.log('Overdrive Spline Tool 2 - Preload script loaded');
});
