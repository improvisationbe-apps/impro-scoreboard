import { app, BrowserWindow, screen, ipcMain } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

let controlWindow: BrowserWindow | null = null;
let projectionWindow: BrowserWindow | null = null;
let autoMoveProjectionOnNewDisplay = false;

const args = process.argv.slice(1);
const serve = args.some(val => val === '--serve');

// ------------------ DOSSIER UTILISATEUR ------------------
const userFolder = path.join(app.getPath('documents'), 'IMPROVISATION.BE App - Files');
if (!fs.existsSync(userFolder)) {
  fs.mkdirSync(userFolder, { recursive: true });
  console.log('Dossier utilisateur créé:', userFolder);
}

// Création des sous-dossiers PUBS, MATCH et AFFICHES (affiches des prochains évènements, pour l'écran de veille)
const subFolders = ['PUBS', 'MATCH', 'AFFICHES'];
subFolders.forEach(sub => {
  const subPath = path.join(userFolder, sub);
  if (!fs.existsSync(subPath)) {
    fs.mkdirSync(subPath, { recursive: true });
    console.log(`Sous-dossier créé: ${subPath}`);
  }
});

// Exposer l’API pour Angular via ipcMain
ipcMain.handle('get-user-folder', () => userFolder);

// Sous-dossiers
const pubsFolder = path.join(userFolder, 'PUBS');
const matchFolder = path.join(userFolder, 'MATCH');
const affichesFolder = path.join(userFolder, 'AFFICHES');

// Retourner les chemins
ipcMain.handle('get-pubs-folder', () => pubsFolder);
ipcMain.handle('get-match-folder', () => matchFolder);
ipcMain.handle('get-affiches-folder', () => affichesFolder);

// Lister le contenu
ipcMain.handle('list-user-files', () => {
  return fs.readdirSync(userFolder);
});
ipcMain.handle('list-pubs-files', () => {
  return fs.readdirSync(pubsFolder);
});
ipcMain.handle('list-match-files', () => {
  return fs.readdirSync(matchFolder);
});
ipcMain.handle('list-affiches-files', () => {
  return fs.readdirSync(affichesFolder);
});
// Contenu d'une affiche (PDF rendu par pdf.js côté Angular) ; uniquement un fichier du dossier AFFICHES
ipcMain.handle('read-affiche-file', (event, fileName: string) => {
  return fs.readFileSync(path.join(affichesFolder, path.basename(fileName)));
});

// Mettre en plein écran une fenêtre spécifique
ipcMain.handle('set-fullscreen', (event, windowName: 'control' | 'projection', fullscreen: boolean) => {
  let win: BrowserWindow | null = windowName === 'control' ? controlWindow : projectionWindow;
  if (win) {
    win.setFullScreen(fullscreen);
  }
});

// Activer/désactiver le déplacement automatique de la projection sur un nouvel écran
ipcMain.handle('set-auto-move-projection-on-new-display', (event, enabled: boolean) => {
  autoMoveProjectionOnNewDisplay = enabled;
  console.log('[auto-move-projection] flag mis à jour:', enabled);
});

// Déplacer une fenêtre sur un écran spécifique
ipcMain.handle('move-window-to-display', (event, windowName: 'control' | 'projection', displayIndex: number) => {
  const displays = screen.getAllDisplays();
  const display = displays[displayIndex] || displays[0];
  let win: BrowserWindow | null = windowName === 'control' ? controlWindow : projectionWindow;
  if (win) {
    const bounds = win.getBounds();
    win.setBounds({
      x: display.bounds.x + 50, // léger offset si nécessaire
      y: display.bounds.y + 50,
      width: bounds.width,
      height: bounds.height
    });
  }
});


// ---------------------------------------------------------

// Empêche plusieurs instances d'Electron
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

app.on('second-instance', () => {
  if (controlWindow) {
    if (controlWindow.isMinimized()) controlWindow.restore();
    controlWindow.focus();
  }
});

function destroyWindows() {
  if (controlWindow) {
    controlWindow.close();
    controlWindow = null;
  }
  if (projectionWindow) {
    projectionWindow.close();
    projectionWindow = null;
  }
}

function createWindows() {
  if (controlWindow || projectionWindow) return;

  const displays = screen.getAllDisplays();
  const externalDisplay = displays.find((d) => d.bounds.x !== 0 || d.bounds.y !== 0);
  const projectionBounds = externalDisplay?.bounds || displays[0].bounds;

  // Fenêtre de contrôle
  controlWindow = new BrowserWindow({
    x: 100,
    y: 100,
    width: 1000,
    height: 800,
    title: 'Contrôle de Match',
    fullscreen: false,
    fullscreenable: true,
    webPreferences: {
      nodeIntegration: true,
      preload: path.join(__dirname, 'preload.js'), // <-- important
      allowRunningInsecureContent: serve,
      contextIsolation: true,
      webSecurity: !serve,
      additionalArguments: ['--windowName=contrôle-de-match']
    },
  });

  // Fenêtre de projection
  projectionWindow = new BrowserWindow({
    x: projectionBounds.x + 100,
    y: projectionBounds.y + 100,
    title: 'Projection',
    width: 1000,
    height: 800,
    fullscreen: false,
    fullscreenable: true,
    webPreferences: {
      nodeIntegration: true,
      preload: path.join(__dirname, 'preload.js'), // <-- important
      allowRunningInsecureContent: serve,
      contextIsolation: true,
      webSecurity: !serve,
      additionalArguments: ['--windowName=projection-de-match']
    },
  });

  if (serve) {
    import('electron-debug').then(debug => {
      debug.default({ isEnabled: true, showDevTools: true });
    });

    // Charge Angular en mode dev
    controlWindow.loadURL('http://localhost:4200/control');
    projectionWindow.loadURL('http://localhost:4200/projection');
  } else {
    let pathIndex = './index.html';
    if (fs.existsSync(path.join(__dirname, '../dist/index.html'))) {
      pathIndex = '../dist/index.html';
    }

    const basePath = path.join(__dirname, pathIndex);
    const baseUrl = `file://${path.resolve(basePath).replace(/\\/g, '/')}`;

    controlWindow.loadURL(`${baseUrl}#/control`);
    projectionWindow.loadURL(`${baseUrl}#/projection`);
  }

  controlWindow.on('closed', () => {
    controlWindow = null;
    projectionWindow = null;
    app.quit();
  });

  projectionWindow.on('closed', () => {
    projectionWindow = null;
    controlWindow = null;
    app.quit();
  });
}

// Sécurité : créer les fenêtres une seule fois
let windowsCreated = false;
function createWindowsOnce() {
  if (windowsCreated) return;
  windowsCreated = true;
  createWindows();
}

app.on('ready', () => {
  destroyWindows();
  setTimeout(createWindowsOnce, 400);

  // Quand un nouvel écran est branché, on déplace automatiquement
  // la fenêtre de projection dessus et on la passe en plein écran.
  // On s'assure aussi que la fenêtre de contrôle reste sur l'écran principal.
  screen.on('display-added', (_event, newDisplay) => {
    if (!autoMoveProjectionOnNewDisplay) return;

    if (projectionWindow) {
      projectionWindow.setFullScreen(false);
      projectionWindow.setBounds({
        x: newDisplay.bounds.x,
        y: newDisplay.bounds.y,
        width: newDisplay.bounds.width,
        height: newDisplay.bounds.height,
      });
      // Laisse le temps à macOS/Windows de finir le déplacement avant le fullscreen
      setTimeout(() => projectionWindow?.setFullScreen(true), 500);
    }

    if (controlWindow) {
      const primary = screen.getPrimaryDisplay();
      controlWindow.setFullScreen(false);
      const bounds = controlWindow.getBounds();
      controlWindow.setBounds({
        x: primary.bounds.x + 100,
        y: primary.bounds.y + 100,
        width: bounds.width,
        height: bounds.height,
      });
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (!controlWindow && !projectionWindow) {
    createWindowsOnce();
  }
});


