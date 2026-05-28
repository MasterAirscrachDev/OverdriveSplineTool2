// Preload script for Electron
// This runs in the renderer process before the web page is loaded

import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  readFile: async (filePath: string) => {
    return ipcRenderer.invoke('read-file', filePath);
  },
  writeFile: async (filePath: string, data: string | Buffer) => {
    return ipcRenderer.invoke('write-file', filePath, data);
  },
  showOpenDialog: (options: any) => {
    return ipcRenderer.invoke('show-open-dialog', options);
  },
  showSaveDialog: (options: any) => {
    return ipcRenderer.invoke('show-save-dialog', options);
  },
  exportPDF: (options: {
    filePath: string;
    svgContent: string;
    width: number;
    height: number;
    paperWidth: number;
    paperHeight: number;
    paperName: string;
  }) => {
    return ipcRenderer.invoke('export-pdf', options);
  },
  loadPrefabs: (): Promise<string | null> => {
    return ipcRenderer.invoke('load-prefabs');
  },
  savePrefabs: (data: string): Promise<boolean> => {
    return ipcRenderer.invoke('save-prefabs', data);
  }
});

window.addEventListener('DOMContentLoaded', () => {
  console.log('Overdrive Spline Tool 2 - Preload script loaded');
});
