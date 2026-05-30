const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('doubaoApp', {
  downloadVideo(downloadUrl) {
    return ipcRenderer.invoke('download-video', downloadUrl);
  },
});
