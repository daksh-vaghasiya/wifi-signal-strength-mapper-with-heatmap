const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getProjects: () => ipcRenderer.invoke('get-projects'),
  createProject: (name) => ipcRenderer.invoke('create-project', name),
  addFloorplan: (data) => ipcRenderer.invoke('add-floorplan', data),
  getFloorplans: (projectId) => ipcRenderer.invoke('get-floorplans', projectId),
  getMeasurements: (floorplanId) => ipcRenderer.invoke('get-measurements', floorplanId),
  deleteMeasurement: (id) => ipcRenderer.invoke('delete-measurement', id),
  scanWifi: (data) => ipcRenderer.invoke('scan-wifi', data),
});
