import * as net from "net";
import * as fs from "fs";
import * as crypto from "crypto";
import {
  a52Encrypt,
  doubleTranspositionEncrypt,
  cfbEncrypt,
} from "../helpers/algorithm.helpers";

export class TcpClient {
  private client: net.Socket | null = null;

  private encryptFile(data: Buffer, algorithm: string): Buffer {
    try {
      const algo = algorithm.toLowerCase().trim();
      switch (algo) {
        case "doubletransposition":
          return doubleTranspositionEncrypt(data);
        case "a5":
        case "a52":
          return a52Encrypt(data);
        case "cfb":
          return cfbEncrypt(data);
        default:
          throw new Error(`Unsupported algorithm: ${algorithm}`);
      }
    } catch (e: any) {
      console.error("Error in encryption phase:", e.message);
      throw new Error(`Encryption failed: ${e.message}`);
    }
  }

  public connectToServer(host: string, port: number): Promise<void> {
    return new Promise((resolve, reject) => {
      this.client = new net.Socket();
      
      this.client.on("connect", () => {
        console.log("TCP Connection established.");
        resolve();
      });
      this.client.on("error", (error) => {
        console.error("TCP Connection error:", error);
        reject(error);
      });

      this.client.connect(port, host);
    });
  }
  public sendFile(filePath: string, algorithm: string = "cfb"): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.client) {
        reject(new Error("Not connected to server"));
        return;
      }
      try {
        const fileContent = fs.readFileSync(filePath);
        const originalSize = fileContent.length;
        const fileName = filePath.split(/[\\/]/).pop() || "unknown";
        const hash = crypto.createHash('md5').update(fileContent).digest('hex');
        console.log(`Encrypting ${fileName} using ${algorithm}...`);
        const encryptedData = this.encryptFile(fileContent, algorithm);
        const fileNameBuffer = Buffer.from(fileName, 'utf-8');
        const hashBuffer = Buffer.from(hash, 'utf-8');
        const algoBuffer = Buffer.from(algorithm.toLowerCase().trim(), 'utf-8');
        const headerSize =
          4 + fileNameBuffer.length +
          8 +
          4 + hashBuffer.length +
          4 + algoBuffer.length;
        const header = Buffer.alloc(headerSize);
        let offset = 0;
        header.writeUInt32LE(fileNameBuffer.length, offset);
        offset += 4;
        fileNameBuffer.copy(header, offset);
        offset += fileNameBuffer.length;
        header.writeBigUInt64LE(BigInt(originalSize), offset);
        offset += 8;
        header.writeUInt32LE(hashBuffer.length, offset);
        offset += 4;
        hashBuffer.copy(header, offset);
        offset += hashBuffer.length;
        header.writeUInt32LE(algoBuffer.length, offset);
        offset += 4;
        algoBuffer.copy(header, offset);
        const finalPacket = Buffer.concat([header, encryptedData]);
        console.log(`Sending: ${fileName} | Encrypted Size: ${encryptedData.length} | Hash: ${hash}`);
        this.client.write(finalPacket, (err) => {
          if (err) {
            console.error("Write error:", err);
            return reject(err);
          }
          console.log("Full packet sent. Closing connection to trigger server processing...");
          if (this.client) {
            this.client.end(); 
          }
          resolve();
        });
      } catch (error) {
        console.error("Send file error:", error);
        reject(error);
      }
    });
  }
  public disconnectFromServer(): void {
    if (this.client) {
      this.client.end();
      this.client = null;
      console.log("Disconnected from server.");
    }
  }
}
export const tcpClient = new TcpClient();