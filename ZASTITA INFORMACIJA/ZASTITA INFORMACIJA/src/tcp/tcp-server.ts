import * as net from "net";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import * as crypto from "crypto";
import { ApplicationState } from "../classes/ApplicationState";
import { decryptFile } from "../helpers/file.helpers";

const TCP_SERVER_DIR = path.join(os.homedir(), "OneDrive", "Desktop", "tcp_received");
//const TCP_SERVER_DIR = path.join(os.homedir(), "Desktop", "tcp_received");

interface FileTransfer {
  filename: string;
  filesize: number; 
  hash: string;
  algorithm: string;
  data: Buffer;
  receivedSize: number;
}
export class TcpServer {
  private server: net.Server | null = null;
  public start(port: number = 3000): net.Server {
    this.server = net.createServer((socket) => {
      let currentTransfer: FileTransfer | null = null;
      let headerBuffer = Buffer.alloc(0);
      socket.on("data", (chunk) => {
        try {
          if (!currentTransfer) {
            headerBuffer = Buffer.concat([headerBuffer, chunk]);
              if (headerBuffer.length >= 20) {
              let offset = 0;
              const filenameLength = headerBuffer.readUInt32LE(offset);
              offset += 4;
              if (headerBuffer.length >= offset + filenameLength + 8 + 4) {
                const filename = headerBuffer.slice(offset, offset + filenameLength).toString().trim();
                offset += filenameLength;   
                const filesize = Number(headerBuffer.readBigUInt64LE(offset));
                offset += 8;
                const hashLength = headerBuffer.readUInt32LE(offset);
                offset += 4;
                if (headerBuffer.length >= offset + hashLength + 4) {
                  const hash = headerBuffer.slice(offset, offset + hashLength).toString().trim();
                  offset += hashLength;
                  const algoLength = headerBuffer.readUInt32LE(offset);
                  offset += 4;
                  if (headerBuffer.length >= offset + algoLength) {
                    const algorithm = headerBuffer.slice(offset, offset + algoLength).toString().trim();
                    offset += algoLength;
                    currentTransfer = {
                      filename,
                      filesize,
                      hash,
                      algorithm,
                      data: Buffer.alloc(0),
                      receivedSize: 0,
                    };
                    console.log(`\nSTART -> Receiving:: ${filename} | Algoritham: ${algorithm}`);
                    const remainingData = headerBuffer.slice(offset);
                    headerBuffer = Buffer.alloc(0);
                    if (remainingData.length > 0) {
                      this.receiveChunk(currentTransfer, remainingData);
                    }
                  }
                }
              }
            }
          } else {
            this.receiveChunk(currentTransfer, chunk);
          }
        } catch (e: any) {
          console.error("Error:", e.message);
          socket.end();
        }
      });
      socket.on("end", () => {
        if (currentTransfer) {
          console.log(`\nEND -> Connectiong ending. Total file size: ${currentTransfer.receivedSize} bytes.`);
          this.processFile(currentTransfer);
          currentTransfer = null; 
        }
      });
      socket.on("error", (err) => {
      });
    });
    this.server.listen(port, "0.0.0.0", () => {
    });
    return this.server;
  }
  private receiveChunk(currentTransfer: FileTransfer, chunk: Buffer) {
    currentTransfer.data = Buffer.concat([currentTransfer.data, chunk]);
    currentTransfer.receivedSize += chunk.length;
      process.stdout.write(`\rPrenos: ${currentTransfer.receivedSize} bajtova...`);
  }
  private processFile(transfer: FileTransfer) {
    try {
      this.logToUI(`Dekripcija: ${transfer.filename}...`, "info");
      let decrypted = decryptFile(transfer.data, transfer.algorithm);
      const finalBuffer = decrypted.slice(0, transfer.filesize);
      const calculatedHash = crypto.createHash('md5').update(finalBuffer).digest('hex').toLowerCase();
      const clientHash = transfer.hash.toLowerCase();
      console.log(`Expected size: ${transfer.filesize}`);
      console.log(`Received size: ${finalBuffer.length}`);
      console.log(`Client MD5: ${clientHash}`);
      console.log(`Server MD5:  ${calculatedHash}`);
      if (calculatedHash === clientHash) {
        if (!fs.existsSync(TCP_SERVER_DIR)) {
          fs.mkdirSync(TCP_SERVER_DIR, { recursive: true });
        }
        const outPath = path.join(TCP_SERVER_DIR, transfer.filename);
        fs.writeFileSync(outPath, finalBuffer);
        const { shell } = require("electron");
        shell.openPath(TCP_SERVER_DIR); 
      } else {
        this.logToUI(`HASH Mismatch! Fajl je oštećen.`, "error");        
        const errorPath = path.join(TCP_SERVER_DIR, "ERROR_" + transfer.filename);
        if (!fs.existsSync(TCP_SERVER_DIR)) fs.mkdirSync(TCP_SERVER_DIR, { recursive: true });
        fs.writeFileSync(errorPath, finalBuffer);
      }
    } catch (err: any) {
      console.error("Error in processFile:", err.message);
      this.logToUI(`Error: ${err.message}`, "error");
    }
  }
  private logToUI(message: string, type: string) {
    ApplicationState.mainWindow?.webContents.send("log-message", { message, type });
  }
  public stop() {
    this.server?.close();
  }
}

export const tcpServer = new TcpServer();