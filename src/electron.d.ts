// Type definitions for Electron APIs exposed via preload

interface ElectronAPI {
  readFile: (filePath: string) => Promise<Buffer>;
  writeFile: (filePath: string, data: string | Buffer) => Promise<boolean>;
  showOpenDialog: (options: any) => Promise<{
    canceled: boolean;
    filePaths: string[];
  }>;
  showSaveDialog: (options: any) => Promise<{
    canceled: boolean;
    filePath?: string;
  }>;
  exportPDF: (options: {
    filePath: string;
    svgContent: string;
    width: number;
    height: number;
    paperWidth: number;
    paperHeight: number;
    paperName: string;
  }) => Promise<{ success: boolean; error?: string }>;
  loadPrefabs: () => Promise<string | null>;
  savePrefabs: (data: string) => Promise<boolean>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
