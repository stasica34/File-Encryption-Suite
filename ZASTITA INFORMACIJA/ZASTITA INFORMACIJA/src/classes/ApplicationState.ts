import { BrowserWindow } from "electron";
import * as chokidar from "chokidar";
import { TcpServer } from "../tcp/tcp-server";

export class ApplicationState {
  // Main application window
  static mainWindow: BrowserWindow | null = null;
  // Directories
  static targetDirectory: string | null = null;
  static encryptedDirectory: string | null = null;
  static decryptedDirectory: string | null = null;
  //FSW
  static fswAlgorithm = "cfb"; 
  static fswEnabled = false;
  static fileWatcher: chokidar.FSWatcher | null = null;
  static fswKey: string = "";
  // TCP Server
  static tcpHost = "0.0.0.0"
  static tcpPort = 3000;
  static serverAlgorithm = "cfb"; 
  static tcpServer: TcpServer | null = null;
  static encryptSecretKey = ""; 
  static decryptSecretKey = "" ; 
}
