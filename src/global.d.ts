export {}; // transforme le fichier en module

declare global {
  interface Window {
    electronAPI: {
      // --- UserFiles ---
      getUserFolder: () => Promise<string>;
      listUserFiles: () => Promise<string[]>;
      getPubsFolder: () => Promise<string>;
      listPubsFiles: () => Promise<string[]>;
      getMatchFolder: () => Promise<string>;
      listMatchFiles: () => Promise<string[]>;
      getAffichesFolder: () => Promise<string>;
      listAffichesFiles: () => Promise<string[]>;
      /** Octets d'un fichier du dossier AFFICHES. */
      readAfficheFile: (fileName: string) => Promise<Uint8Array>;

      // --- Window ---
      setFullscreen: (windowName: 'control' | 'projection', fullscreen: boolean) => Promise<void>;
      moveWindowToDisplay: (windowName: 'control' | 'projection', displayIndex: number) => Promise<void>;
      setAutoMoveProjectionOnNewDisplay: (enabled: boolean) => Promise<void>;
    };
  }
}
