// Type definitions for Electron APIs exposed via preload

interface ElectronAPI {
  readFile: (filePath: string) => Buffer;
  writeFile: (filePath: string, data: string | Buffer) => boolean;
  basename: (filePath: string) => string;
  extname: (filePath: string) => string;
  dirname: (filePath: string) => string;
  join: (...paths: string[]) => string;
  showOpenDialog: (options: any) => Promise<{
    canceled: boolean;
    filePaths: string[];
  }>;
  showSaveDialog: (options: any) => Promise<{
    canceled: boolean;
    filePath?: string;
  }>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
