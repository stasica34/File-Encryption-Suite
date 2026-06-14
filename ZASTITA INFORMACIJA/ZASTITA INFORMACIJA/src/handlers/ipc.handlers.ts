import { dialog, ipcMain } from "electron";
import { ApplicationState } from "../classes/ApplicationState";
import path from "path";
import fs from "fs";
import {
  decryptFile,
  encryptFile,
  ensureDirectoryExists,
} from "../helpers/file.helpers";
import { startFileWatcher } from "../helpers/fsw.helpers";
import { tcpServer } from "../tcp/tcp-server";
import { getLocalIPAddress } from "../helpers/network.helpers";
import { setCustomKey } from "../helpers/key.helpers";
import { tcpClient } from "../tcp/tcp-client";
import crypto from "crypto";
import { md5Encrypt } from "../helpers/algorithm.helpers";

const chokidar = require('chokidar');
let watcher = null;

export function registerIpcHandlers() {
  console.log("IPC handlers registered");
  ipcMain.handle("choose-file", async () => {
    if (!ApplicationState.mainWindow) return null;
    const result = await dialog.showOpenDialog(ApplicationState.mainWindow, {
      properties: ["openFile"],
      filters: [
        { name: "All Files", extensions: ["*"] },
        { name: "Text Files", extensions: ["txt"] },
        { name: "Archives", extensions: ["zip", "rar", "7z"] },
        { name: "Documents", extensions: ["pdf", "docx", "xlsx"] },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    const filePath = result.filePaths[0];
    const fileName = path.basename(filePath);
    const fileExtension = path.extname(fileName).toLowerCase();
    return {
      path: filePath,
      name: fileName,
    };
  });
  ipcMain.handle("choose-directory", async (_, title: string) => {
    if (!ApplicationState.mainWindow) return null;
    const result = await dialog.showOpenDialog(ApplicationState.mainWindow, {
      properties: ["openDirectory"],
      title: title,
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    return result.filePaths[0];
  });
  ipcMain.handle("get-config", async () => {
    return {
      fswEnabled: ApplicationState.fswEnabled,
      targetDirectory: ApplicationState.targetDirectory,
      encryptedDirectory: ApplicationState.encryptedDirectory,
      decryptedDirectory: ApplicationState.decryptedDirectory,
      fswAlgorithm: ApplicationState.fswAlgorithm,
      serverAlgorithm: ApplicationState.serverAlgorithm,
      tcpHost: ApplicationState.tcpHost,
      tcpPort: ApplicationState.tcpPort,
      encryptSecretKey: ApplicationState.encryptSecretKey,
      decryptSecretKey: ApplicationState.decryptSecretKey,
      algorithms: ["doubleTransposition", "a5", "cfb"],
    };
  });
  //Keys
  ipcMain.handle("get-encrypt-secret-key", async () => {
    return ApplicationState.encryptSecretKey;
  });
  ipcMain.handle("get-decrypt-secret-key", async () => {
    return ApplicationState.decryptSecretKey;
  });
  ipcMain.handle("set-encrypt-secret-key", async (_, customKey: string) => {
    ApplicationState.encryptSecretKey = setCustomKey(customKey);

    return ApplicationState.encryptSecretKey;
  });
  ipcMain.handle("set-decrypt-secret-key", async (_, customKey: string) => {
    ApplicationState.decryptSecretKey = setCustomKey(customKey);

    return ApplicationState.decryptSecretKey;
  });
  //Files
  ipcMain.handle("encrypt-file", async (_, filePath: string, algorithm: string) => {
    if (!ApplicationState.encryptedDirectory) {
        throw new Error("Encrypted directory not set. Please configure directories first.");
    }
    const key = ApplicationState.encryptSecretKey;
    if (!key || key.trim() === "") {
        throw new Error("Rejected: You haven't set an encryption key.");
    }
    const fileContent = fs.readFileSync(filePath);
    const stats = fs.statSync(filePath);
    const fileName = path.basename(filePath);
    const crypto = require('crypto');
    const originalHash = md5Encrypt(fileContent);
    // const originalHash = crypto.createHash('md5').update(fileContent).digest('hex');
    const metadata = {
        fileName: fileName,
        fileSize: stats.size,
        createdAt: stats.birthtime, 
        encryptionAlgorithm: algorithm,
        hashAlgorithm: "MD5",
        originalHash: originalHash
    };
    const headerBuffer = Buffer.from(JSON.stringify(metadata), 'utf-8');
    const headerSize = Buffer.alloc(4);
    headerSize.writeUInt32BE(headerBuffer.length, 0);
    const encryptedData = encryptFile(fileContent, algorithm);
    const finalPayload = Buffer.concat([
        headerSize,
        headerBuffer,
        encryptedData
    ]);
    ensureDirectoryExists(ApplicationState.encryptedDirectory);
    const encryptedFilePath = path.join(
        ApplicationState.encryptedDirectory,
        `${fileName}.encrypted`
    );
    fs.writeFileSync(encryptedFilePath, finalPayload);
    if (ApplicationState.mainWindow) {
        ApplicationState.mainWindow.webContents.send("log-message", {
            message: `Manual encryption with Metadata completed: ${fileName}`,
            type: "success",
        });
        ApplicationState.mainWindow.webContents.send("display-metadata", metadata);
    }
    return {
        outputPath: encryptedFilePath,
        metadata: metadata 
    };
  });
  ipcMain.handle("choose-encrypted-file", async () => {
    if (!ApplicationState.mainWindow) return null;
    const result = await dialog.showOpenDialog(ApplicationState.mainWindow, {
      properties: ["openFile"],
      filters: [
        { name: "Encrypted Files", extensions: ["encrypted"] },
        { name: "All Files", extensions: ["*"] },
        { name: "Archives", extensions: ["zip", "rar", "7z"] },
        { name: "Documents", extensions: ["pdf", "docx", "xlsx"] },
      ],
      defaultPath: ApplicationState.encryptedDirectory || undefined,
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    const filePath = result.filePaths[0];
    const fileName = path.basename(filePath);
    const fileExtension = path.extname(fileName).toLowerCase();
    if (fileExtension !== ".encrypted") {
      if (ApplicationState.mainWindow) {
        ApplicationState.mainWindow.webContents.send("log-message", {
          message: `Decryption only accepts .encrypted files. Selected: ${fileName}`,
          type: "error",
        });
      }
      return null;
    }
    return {
      path: filePath,
      name: fileName,
    };
  });
  ipcMain.handle("decrypt-file", async (_, filePath: string, algorithm: string) => {
    const targetDir = ApplicationState.decryptedDirectory;
    if (!targetDir) {
      throw new Error("The decryption folder is not set. Please select a folder first..");
    }
    const key = ApplicationState.decryptSecretKey;
    if (!key || key.trim() === "") {
        throw new Error("Rejected: No decryption key is set.");
    }
    const fullBuffer = fs.readFileSync(filePath);
    const headerSize = fullBuffer.readUInt32BE(0);
    const headerBuffer = fullBuffer.slice(4, 4 + headerSize);
    const metadata = JSON.parse(headerBuffer.toString('utf-8'));
    const encryptedPayload = fullBuffer.slice(4 + headerSize);
    const decryptedData = decryptFile(encryptedPayload, metadata.encryptionAlgorithm || algorithm);
    ensureDirectoryExists(targetDir);
        const outputPath = path.join(targetDir, metadata.fileName);
    fs.writeFileSync(outputPath, decryptedData);
    if (ApplicationState.mainWindow) {
      ApplicationState.mainWindow.webContents.send("log-message", {
        message: `Metadata header found for ${metadata.fileName}. Decryption completed successfully.`,
        type: "success",
      });
            ApplicationState.mainWindow.webContents.send("display-metadata", metadata);
    }
    return { 
        outputPath: outputPath,
        metadata: metadata 
    };
  });
  //Directories
  ipcMain.handle("set-target-directory", async (_, dirPath: string | null) => {
    ApplicationState.targetDirectory = dirPath;
    if (dirPath && dirPath.trim() !== "") {
        ensureDirectoryExists(dirPath);
        if (ApplicationState.fswEnabled) {
            startFileWatcher();
            if (ApplicationState.mainWindow) {
                ApplicationState.mainWindow.webContents.send("log-message", {
                    message: "File System Watcher restarted with new target directory",
                    type: "info",
                });
            }
        }
    } else {
        if (ApplicationState.fileWatcher) {
        await ApplicationState.fileWatcher.close();
        ApplicationState.fileWatcher = null;
        console.log("File watcher stopped.");
        }    
      }
    return { success: true };
  });
  ipcMain.handle("set-encrypted-directory", async (_, dirPath: string | null) => {
    ApplicationState.encryptedDirectory = dirPath;
    if (dirPath && dirPath.trim() !== "") {
        ensureDirectoryExists(dirPath as string);
    } 
    return { success: true };
  });
  ipcMain.handle("set-decrypted-directory", async (_, dirPath: string | null) => {
    ApplicationState.decryptedDirectory = dirPath;
    if (dirPath && dirPath.trim() !== "") {
        ensureDirectoryExists(dirPath);
    } 
    return { success: true };
  });
  //FSW
  ipcMain.handle("toggle-fsw", async (_, enabled: boolean) => {
    if (enabled) {
      if (!ApplicationState.targetDirectory) {
        return {
          enabled: false,
          error: "Morate izabrati barem Target folder!",
        };
      }
      if (!ApplicationState.encryptedDirectory) {
        ApplicationState.encryptedDirectory = ApplicationState.targetDirectory;
                if (ApplicationState.mainWindow) {
            ApplicationState.mainWindow.webContents.send("fsw-config-sync", {
                encryptedDirectory: ApplicationState.targetDirectory
            });
        }
      }
    }
    if (!enabled && ApplicationState.tcpServer) {
      return {
        enabled: ApplicationState.fswEnabled,
        error: "Cannot disable FSW: TCP Server is running.",
      };
    }
    ApplicationState.fswEnabled = enabled;
    if (enabled) {
      startFileWatcher();
    } else {
      if (ApplicationState.fileWatcher) {
        await ApplicationState.fileWatcher.close();
        ApplicationState.fileWatcher = null;
      }
    }
    return { enabled: ApplicationState.fswEnabled };
  });
  ipcMain.handle("get-fsw-status", async () => {
    return {
      enabled: ApplicationState.fswEnabled,
      targetDirectory: ApplicationState.targetDirectory,
      encryptedDirectory: ApplicationState.encryptedDirectory,
      decryptedDirectory: ApplicationState.decryptedDirectory,
    };
  });
  ipcMain.handle("set-fsw-algorithm", async (_, algorithm: string) => {
    ApplicationState.fswAlgorithm = algorithm;
    return true;
  });
  //TCP
  ipcMain.handle("set-server-algorithm", async (_, algorithm: string) => {
    ApplicationState.serverAlgorithm = algorithm;
    return true;
  });
  ipcMain.handle("set-tcp-config", async (_, host: string, port: number) => {
    ApplicationState.tcpHost = host;
    ApplicationState.tcpPort = port;

    if (ApplicationState.mainWindow) {
      ApplicationState.mainWindow.webContents.send("log-message", {
        message: `TCP config set to: ${host}:${port}`,
        type: "info",
      });
    }
    return true;
  });
  ipcMain.handle("set-tcp-host", async (_, host: string) => {
    ApplicationState.tcpHost = host;
    if (ApplicationState.mainWindow) {
      ApplicationState.mainWindow.webContents.send("log-message", {
        message: `TCP host set to: ${host}`,
        type: "info",
      });
    }
    return true;
  });
  ipcMain.handle("set-tcp-port", async (_, port: number) => {
    ApplicationState.tcpPort = port;
    if (ApplicationState.mainWindow) {
      ApplicationState.mainWindow.webContents.send("log-message", {
        message: `TCP port set to: ${port}`,
        type: "info",
      });
    }
    return true;
  });
 ipcMain.handle("start-tcp-server", async (_, port?: number) => {
  try {
    const serverPort = port || ApplicationState.tcpPort;
    tcpServer.start(serverPort);
    ApplicationState.tcpServer = tcpServer;
    if (ApplicationState.mainWindow) {
      ApplicationState.mainWindow.webContents.send("log-message", {
        message: `TCP server started on port ${serverPort}`,
        type: "success",
      });
    }
    return { success: true };
  } 
  catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (ApplicationState.mainWindow) {
      ApplicationState.mainWindow.webContents.send("log-message", {
        message: `Failed to start TCP server: ${errorMessage}`,
        type: "error",
      });
    }
    return { success: false };
  }
  });
  ipcMain.handle("stop-tcp-server", async () => {
    try {
      if (!ApplicationState.tcpServer) {
        if (ApplicationState.mainWindow) {
          ApplicationState.mainWindow.webContents.send("log-message", {
            message: "TCP server is not running",
            type: "warning",
          });
        }
        return { success: false };
      }
      ApplicationState.tcpServer.stop();
      ApplicationState.tcpServer = null;
      if (ApplicationState.mainWindow) {
        ApplicationState.mainWindow.webContents.send("log-message", {
          message: "TCP server stopped",
          type: "info",
        });
      }
      return { success: true };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      if (ApplicationState.mainWindow) {
        ApplicationState.mainWindow.webContents.send("log-message", {
          message: `Failed to stop TCP server: ${errorMessage}`,
          type: "error",
        });
      }
      return { success: false };
    }
  });
  ipcMain.handle("get-local-ip", async () => {
    return getLocalIPAddress();
  });
  ipcMain.handle("send-tcp-file", async (_, host, port, filePath, algorithm) => {
    console.log(`Data: Host=${host}, Port=${port}, File=${filePath}`);
    try {
        if (!ApplicationState.mainWindow) {
            console.error("ERROR: ApplicationState.mainWindow is NULL!");
        }
        console.log("Connecting...");
        await tcpClient.connectToServer(host, port);
        console.log("Connected!");
        ApplicationState.mainWindow?.webContents.send("log-message", {
            message: `Connected! Sending ${path.basename(filePath)}`,
            type: "info",
        });
        console.log("Sending file...");
        await tcpClient.sendFile(filePath, algorithm);
        console.log("Sent!");
        tcpClient.disconnectFromServer();
        return { success: true };
    } catch (error: any) {
        console.error("Error sending TCP file:", error.message);
        return { success: false, error: error.message };
    }
  });
  //HASH
 ipcMain.handle("calculate-md5", async (_, filePath: string) => {
    try {
      if (!fs.existsSync(filePath)) {
        throw new Error("The file does not exist: " + filePath);
      }  
      const fileBuffer = fs.readFileSync(filePath);
      const hashSum = crypto.createHash('md5');
      hashSum.update(fileBuffer);
      const finalHash = hashSum.digest('hex');
      return finalHash;
    } catch (error) {
      throw error;
    }
  });
}