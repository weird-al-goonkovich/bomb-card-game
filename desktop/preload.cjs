const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('bombDesktop', {
  platform: process.platform,
});
