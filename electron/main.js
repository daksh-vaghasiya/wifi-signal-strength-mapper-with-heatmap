import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import { initDB, createProject, getProjects, insertScanData, getMeasurements, addFloorplan, getFloorplans, deleteMeasurement } from './database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false
    },
  });

  if (process.env.NODE_ENV !== 'production' && !app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
    // mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  initDB(app.getPath('userData'));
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

// IPC Handlers
ipcMain.handle('get-projects', async () => {
  return await getProjects();
});

ipcMain.handle('create-project', async (event, name) => {
  return await createProject(name);
});

ipcMain.handle('add-floorplan', async (event, { projectId, imagePath, scaleFactor }) => {
  return await addFloorplan(projectId, imagePath, scaleFactor);
});

ipcMain.handle('get-floorplans', async (event, projectId) => {
  return await getFloorplans(projectId);
});

ipcMain.handle('get-measurements', async (event, floorplanId) => {
  return await getMeasurements(floorplanId);
});

ipcMain.handle('delete-measurement', async (event, measurementId) => {
  return await deleteMeasurement(measurementId);
});

// Wi-Fi Scan Handler
ipcMain.handle('scan-wifi', async (event, { floorplanId, x, y }) => {
  return new Promise((resolve, reject) => {
    const pythonPath = path.join(__dirname, '../python_scan_module/scanner.py');
    const pythonProcess = spawn('python3', [pythonPath]);

    let dataObj = '';
    let errorObj = '';

    pythonProcess.stdout.on('data', (data) => {
      dataObj += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      errorObj += data.toString();
    });

    pythonProcess.on('close', async (code) => {
      if (code !== 0) {
        console.error('Python script failed:', errorObj);
        resolve({ success: false, error: errorObj });
        return;
      }
      try {
        const scanResults = JSON.parse(dataObj);
        
        // Data Access Layer to save results
        const result = await insertScanData(floorplanId, x, y, scanResults);
        resolve({ success: true, measurementId: result.measurementId, data: scanResults });
      } catch (e) {
        console.error('Failed to parse Python output:', dataObj);
        resolve({ success: false, error: 'JSON parse error: ' + e.message });
      }
    });
  });
});
