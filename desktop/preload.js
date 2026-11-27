const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('afri', {
  call: (channel, payload) => ipcRenderer.invoke(channel, payload),
  onDatabaseChanged: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('database-changed', handler);
    return () => ipcRenderer.removeListener('database-changed', handler);
  }
});