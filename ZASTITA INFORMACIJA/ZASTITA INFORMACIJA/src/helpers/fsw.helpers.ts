import path from "path";
import { ApplicationState } from "../classes/ApplicationState";
import { encryptFile, ensureDirectoryExists } from "./file.helpers";
import fs from "fs";
import chokidar from "chokidar";

async function processFile(filePath: string, sendLog: Function) {
    try {
        //fajl sa putanje
        const fileName = path.basename(filePath);
        //za racunanje hesa
        const crypto = require('crypto'); 
        //ako je fajl nepostoji kao i direktorijum - prekidaj
        if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return;
        //ukoliko ima ekstenziju .encrypted, onda je vec procesiran - prekidaj
        if (fileName.endsWith(".encrypted")) return;
        //log novi fajl
        sendLog(`[FSW] A new file is detected: ${fileName}`, "info");
        //citamo ceo sadrzaj fajl u mem(vuffer)
        const fileContent = fs.readFileSync(filePath);
        //sve iz fajla - vel datum, ..
        const stats = fs.statSync(filePath);
        //pravimo md5 hash na oridjidji fajl
        const originalHash = crypto.createHash('md5').update(fileContent).digest('hex');
        const metadata = {
            fileName: fileName,
            fileSize: stats.size,
            createdAt: stats.birthtime, 
            encryptionAlgorithm: ApplicationState.fswAlgorithm,
            hashAlgorithm: "MD5",
            originalHash: originalHash
        };
        //metadata - json
        const headerBuffer = Buffer.from(JSON.stringify(metadata), 'utf-8');
        const headerSize = Buffer.alloc(4);
        //upistujemo kao big endian broj bajtova koji zauzima header
        headerSize.writeUInt32BE(headerBuffer.length, 0);
        const encryptedData = encryptFile(fileContent, ApplicationState.fswAlgorithm);
        //spajamo sve u jedan stream - prvo 4 bajta za header size, zatim header, pa enkriptovani sadrzaj
        const finalPayload = Buffer.concat([
            headerSize,
            headerBuffer,
            encryptedData
        ]);
        const dirX = "C:\\Users\\Kostić\\OneDrive\\Desktop\\fsw_encrypted";
        const encryptedFilePath = path.join(dirX, `${fileName}.encrypted`);
        fs.writeFileSync(encryptedFilePath, finalPayload);
        sendLog(`[FSW] Success! "${fileName}" is encrypted and saved to ${dirX}`, "success");
        ApplicationState.mainWindow?.webContents.send("display-metadata", metadata);
        ApplicationState.mainWindow?.webContents.send("file-encrypted", {
            originalName: fileName,
            fullPath: dirX
        });

    } catch (err) {
        sendLog(`[FSW Error] ${err}`, "error");
    }
}
export function startFileWatcher() {
    //ako vec postoji watcher, zatvori ga da ne bi bilo duplih
    if (ApplicationState.fileWatcher) {
        ApplicationState.fileWatcher.close();
    }
    if (!ApplicationState.fswEnabled || !ApplicationState.targetDirectory) return;
    const dirX = "C:\\Users\\Kostić\\OneDrive\\Desktop\\fsw_encrypted";
    ensureDirectoryExists(ApplicationState.targetDirectory);
    ensureDirectoryExists(dirX);
    ApplicationState.encryptedDirectory = dirX;

    const sendLog = (message: string, type: "info" | "success" | "warning" | "error") => {
        ApplicationState.mainWindow?.webContents.send("log-message", { message, type });
    };
    sendLog(`[FSW] Watching: ${ApplicationState.targetDirectory}`, "info");
    sendLog(`[FSW] Save in: ${dirX}`, "info");
    try {
        //skenira sve fajlove koji vec postoje u target direktorijumm pre nego sto wathcer upali
        const existingFiles = fs.readdirSync(ApplicationState.targetDirectory);
        existingFiles.forEach(file => {
        processFile(path.join(ApplicationState.targetDirectory!, file), sendLog);
        });
    } catch (e) {
        sendLog(`error ${e}`, "error");
    }
    //pracenje promene u realom vremenu
    ApplicationState.fileWatcher = chokidar.watch(ApplicationState.targetDirectory, {
        ignored: /(^|[\/\\])\../, 
        persistent: true,
        ignoreInitial: true, //ne reaguj na fajlove u dir
        usePolling: true, //stalno provevaramo promene
        interval: 100,//na koliko cesto ms 
        awaitWriteFinish: { //cekaj promene novog fajla
            stabilityThreshold: 2000,//vreme za pormene
            pollInterval: 100//proverava velicinu
        },
    });
    ApplicationState.fileWatcher.on("add", (filePath) => {
        sendLog(`[FSW] Detected a new file: ${path.basename(filePath)}`, "info");
        processFile(filePath, sendLog);
    });
    ApplicationState.fileWatcher.on("error", error => sendLog(`Watcher error: ${error}`, "error"));
}