"use strict";
const { ipcRenderer } = require("electron");
const Swal = require("sweetalert2");
// UI Elements
const logElement = document.getElementById("log");
const chooseFileButton = document.getElementById("chooseFile");
const chooseFileText = document.getElementById("chooseFileText");
const encryptButton = document.getElementById("encrypt");
const algorithmSelect = document.getElementById("algorithm");
const chooseEncryptedFileButton = document.getElementById("chooseEncryptedFile");
const chooseEncryptedFileText = document.getElementById("chooseEncryptedFileText");
const decryptButton = document.getElementById("decrypt");
const decryptAlgorithmSelect = document.getElementById("decryptAlgorithmSelect");
const fswToggle = document.getElementById("fswToggle");
const manualWrapper = document.getElementById('manualWrapper');
const fswToggleLabel = document.getElementById("fswToggleLabel");
const targetDirDisplay = document.getElementById("targetDirDisplay");
const encryptedDirDisplay = document.getElementById("encryptedDirDisplay");
const selectTargetDir = document.getElementById("selectTargetDir");
const selectEncryptedDir = document.getElementById("selectEncryptedDir");
const fswAlgorithmSelect = document.getElementById("fswAlgorithmSelect");
const clearDirsBtn = document.getElementById("clearDirs");
const selectDecryptedDir = document.getElementById("selectDecryptedDir");
const decryptedDirDisplay = document.getElementById("decryptedDirDisplay");
const btnMd5 = document.getElementById('runMd5');
const md5Display = document.getElementById('md5ResultDisplay'); 
const tcpMasterToggle = document.getElementById("tcpMasterToggle");
const tcpMasterToggleLabel = document.getElementById("tcpMasterToggleLabel");
const targetSectionWrapper = document.getElementById("targetSectionWrapper");
const tcpClientSection = document.getElementById("tcpClientSection");
const tcpServerSection = document.getElementById("tcpServerSection");
const clientHostInput = document.getElementById("clientHostInput");
const clientPortInput = document.getElementById("clientPortInput");
const serverHostDisplay = document.getElementById("serverHostDisplay");
const serverPortInput = document.getElementById("serverPortInput");
const chooseTcpFile = document.getElementById("chooseTcpFile");
const chooseTcpFileText = document.getElementById("chooseTcpFileText");
const tcpAlgorithmSelect = document.getElementById("tcpAlgorithmSelect");
const sendFileBtn = document.getElementById("sendFileBtn");
const startServerBtn = document.getElementById("startServerBtn");
const stopServerBtn = document.getElementById("stopServerBtn");
const encryptSecretKeyInput = document.getElementById("encryptSecretKeyInput");
const decryptSecretKeyInput = document.getElementById("decryptSecretKeyInput");
const recentList = document.getElementById('recentList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const STORAGE_KEY = 'crypto_history';
const helpBtn = document.getElementById('helpBtn');
const instructions = document.getElementById('instructions');
const algoSelect = document.getElementById('fswAlgorithmSelect');
let selectedFile = null;
let selectedEncryptedFile = null;
let selectedTcpFile = null;


//log
function log(message, type = "info") {
    const entry = document.createElement("div");
    entry.className = `log-entry ${type}`;
    entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    logElement.appendChild(entry);
    logElement.scrollTop = logElement.scrollHeight;
}

//DOM
document.addEventListener("DOMContentLoaded", async () => {
    try {
        await updateFSWStatus();
        log("File Encryption Suite initialized", "success");
        if (targetSectionWrapper) {
            targetSectionWrapper.classList.add("hidden"); 
        }
        try {
            const localIP = await ipcRenderer.invoke("get-local-ip");
            serverHostDisplay.value = localIP;
        }
        catch (error) {
            serverHostDisplay.value = "0.0.0.0";
        }
        updateEncryptFileStatus(null);
        updateDecryptFileStatus(null);
        updateTcpFileStatus(null);
        tcpClientSection.classList.add("hidden");
        tcpServerSection.classList.add("hidden");
        tcpMasterToggle.checked = false;
    }
    catch (error) {
        log("Error initializing application", "error");
    }
});
window.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("themeToggle");
  const themeIcon = document.getElementById("themeIcon");
  const themeText = document.getElementById("themeText");
  const root = document.documentElement;
  const sunIconUrl = "./slike/sun.png";
  const moonIconUrl = "./slike/day-and-night.png";
  const updateToggleButton = (isDark) => {
    if (isDark) {
      themeIcon.src = sunIconUrl;
      themeText.textContent = "Light Mode";
    } else {
      themeIcon.src = moonIconUrl;
      themeText.textContent = "Dark Mode";
    }
  };
  if (localStorage.theme === "dark") {
    root.classList.add("dark");
    updateToggleButton(true);
  } else {
    updateToggleButton(false);
  }

  toggle.addEventListener("click", () => {
    root.classList.toggle("dark");
    const isDark = root.classList.contains("dark");

    if (isDark) {
      localStorage.theme = "dark";
      updateToggleButton(true);
    } else {
      localStorage.theme = "light";
      updateToggleButton(false);
    }
  });
});

// UI Status Update Functions
function updateEncryptFileStatus(file) {
    var _a, _b;
    if (file) {
        chooseFileText.textContent = file.name;
        (_a = chooseFileText.parentElement) === null || _a === void 0 ? void 0 : _a.classList.add("has-file");
    }
    else {
        chooseFileText.textContent = "Click to choose file...";
        (_b = chooseFileText.parentElement) === null || _b === void 0 ? void 0 : _b.classList.remove("has-file");
    }
if (md5Display) {
        md5Display.innerText = "Waiting for action...";
    }}
function updateDecryptFileStatus(file) {
    var _a, _b;
    if (file) {
        chooseEncryptedFileText.textContent = file.name;
        (_a = chooseEncryptedFileText.parentElement) === null || _a === void 0 ? void 0 : _a.classList.add("has-file");
    }
    else {
        chooseEncryptedFileText.textContent = "Click to choose encrypted file...";
        (_b = chooseEncryptedFileText.parentElement) === null || _b === void 0 ? void 0 : _b.classList.remove("has-file");

    }
    if (md5Display) md5Display.innerText = "Waiting for action...";
}
function updateTcpFileStatus(file) {
    var _a, _b;
    if (file) {
        chooseTcpFileText.textContent = file.name;
        (_a = chooseTcpFileText.parentElement) === null || _a === void 0 ? void 0 : _a.classList.add("has-file");
        sendFileBtn.disabled = false;
    }
    else {
        chooseTcpFileText.textContent = "Click to choose file...";
        (_b = chooseTcpFileText.parentElement) === null || _b === void 0 ? void 0 : _b.classList.remove("has-file");
        sendFileBtn.disabled = true;
    }
}


// Listen for file encryption events from main process
ipcRenderer.on("file-encrypted", async (_, data) => {
    const actualPath = data.fullPath || "C:\\Users\\Kostić\\OneDrive\\Desktop\\fsw_encrypted";
    Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'FSW: File Encrypted',
        html: `Saved in: <br><small style="color: #60a5fa;">${actualPath}</small>`,
        showConfirmButton: false,
        timer: 5000,
        timerProgressBar: true
    });
    log(`[FSW] Success! File "${data.originalName}" saved in: ${actualPath}`, "success");    
    addToHistory('FSW AUTO', data.originalName);
});




// File selection
chooseFileButton.addEventListener("click", async () => {
    try {
        const result = await ipcRenderer.invoke("choose-file");
        if (result) {
            selectedFile = result;
            updateEncryptFileStatus(selectedFile);
            log(`Selected file: ${result.name}`, "info");
            decryptSecretKeyInput.classList.add("hidden"); 
            decryptedDirDisplay.classList.add("hidden");       
            selectDecryptedDir.classList.add("hidden");
        }
    }
    catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        log(`Error selecting file: ${errorMessage}`, "error");
    }
});
// Encryption
encryptButton.addEventListener("click", async () => {
    if (!selectedFile) {
        Swal.fire({
            icon: 'warning',
            title: 'Niste izabrali fajl',
            text: 'Molimo vas da prvo izaberete šifrovani fajl (.encrypted) koji želite da dekriptujete.',
            confirmButtonColor: '#2b0f45', 
            confirmButtonText: 'U redu'
        });
        return;;
    }
    const currentKey = encryptSecretKeyInput.value.trim();
    if (!currentKey) {
        Swal.fire({
            icon: 'warning',
            title: 'Kljuc nedostaje',
            text: 'Unesite kljuc za enkripciju pre nego sto kliknete na Encrypt!',
            confirmButtonColor: '#2b0f45'
        });
        return;
    }
    try {
    await ipcRenderer.invoke("set-encrypt-secret-key", currentKey);
        const status = await ipcRenderer.invoke("get-fsw-status");
        if (!status.encryptedDirectory) {
            log("Encrypted directory not configured. Please configure directories first.", "error");
            return;
        }
    }
    catch (error) {
        log("Error checking configuration", "error");
        return;
    }
    try {
        const result = await ipcRenderer.invoke("encrypt-file", selectedFile.path, algorithmSelect.value);
        log(`File encrypted successfully: ${result.outputPath}`, "success");
        addToHistory('ENCRYPTED', selectedFile.name);
        selectedFile = null; 
        encryptSecretKeyInput.value = ""; 
                if (typeof updateEncryptFileStatus === "function") {
            updateEncryptFileStatus(null); 
        }
        setTimeout(() => {
        const dw = document.getElementById("decryptWrapper");
        if (dw) dw.classList.remove("hidden");
        const dsk = document.getElementById("decryptSecretKeyInput");
        if (dsk) dsk.classList.remove("hidden");
        const ddd = document.getElementById("decryptedDirDisplay");
        if (ddd) {
            ddd.classList.remove("hidden");
            if (ddd.parentElement) ddd.parentElement.classList.remove("hidden");
        }
        const sdd = document.getElementById("selectDecryptedDir");
        if (sdd) sdd.classList.remove("hidden");
        }, 1000);
    }
    catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const cleanError = errorMessage.includes("Error invoking remote method")
            ? errorMessage.split(": ").slice(-1)[0]
            : errorMessage;
        log(`Encryption failed: ${cleanError}`, "error");
const dw = document.getElementById("decryptWrapper");
    if (dw) {
        dw.classList.remove("hidden");
    }    }
});
// Encrypted file selection
chooseEncryptedFileButton.addEventListener("click", async () => {
    try {
        const result = await ipcRenderer.invoke("choose-encrypted-file");
        if (result) {
            selectedEncryptedFile = result;
            updateDecryptFileStatus(selectedEncryptedFile);
            log(`Selected encrypted file: ${result.name}`, "info");
            encryptSecretKeyInput.classList.add("hidden");
            encryptedDirDisplay.classList.add("hidden");
            selectEncryptedDir.classList.add("hidden");
        }
    }
    catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        log(`Error selecting encrypted file: ${errorMessage}`, "error");
    }
});
// Decryption
decryptButton.addEventListener("click", async () => {
    if (!selectedEncryptedFile) {
        Swal.fire({
            icon: 'warning',
            title: 'Niste izabrali fajl',
            text: 'Molimo vas da prvo izaberete šifrovani fajl (.encrypted) koji želite da dekriptujete.',
            confirmButtonColor: '#2b0f45', 
            confirmButtonText: 'U redu'
        });
        return;
    }

    const currentKey = decryptSecretKeyInput.value.trim();
    if (!currentKey) {
        Swal.fire({
            icon: 'warning',
            title: 'Ključ nedostaje',
            text: 'Morate uneti ključ da biste mogli da dekriptujete fajl!',
            confirmButtonColor: '#2b0f45'
        });
        return;
    }

    try {
        const algorithm = decryptAlgorithmSelect.value;
        const result = await ipcRenderer.invoke("decrypt-file", selectedEncryptedFile.path, algorithm);
        
        log(`Using ${algorithm} algorithm for decryption`, "info");
        addToHistory('DECRYPTED', selectedEncryptedFile.name);
        log(`File decrypted successfully: ${result.outputPath}`, "success");
        selectedEncryptedFile = null; 
        decryptSecretKeyInput.value = ""; 

        if (typeof updateDecryptFileStatus === "function") {
            updateDecryptFileStatus(null);
        }
        setTimeout(() => {
            if (typeof encryptWrapper !== 'undefined') {
                encryptWrapper.classList.remove("hidden");
                encryptWrapper.style.display = "flex"; 
            }
            const lockedInput = document.getElementById("encryptSecretKeyInput");
            if (lockedInput) {
                lockedInput.classList.remove("hidden");
            }
            if (typeof selectEncryptedDir !== 'undefined') {
                selectEncryptedDir.classList.remove("hidden");
            }
            if (typeof encryptedDirDisplay !== 'undefined') {
                encryptedDirDisplay.classList.remove("hidden");
            }
        }, 1000);

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const cleanError = errorMessage.includes("Error invoking remote method")
            ? errorMessage.split(": ").slice(-1)[0]
            : errorMessage;
        
        log(`Decryption failed: ${cleanError}`, "error");
        if (typeof encryptWrapper !== 'undefined') {
            encryptWrapper.classList.remove("hidden");
        }
    }
});



fswToggle.addEventListener("change", async () => {
    const isChecked = fswToggle.checked;
    
    if (isChecked) {
        if (tcpMasterToggle.checked) {
            tcpMasterToggle.checked = false;
            tcpMasterToggleLabel.textContent = "Offline";
            tcpMasterToggleLabel.style.color = "";
            tcpClientSection.classList.add("hidden");
            tcpServerSection.classList.add("hidden");
            selectedTcpFile = null;
            updateTcpFileStatus(null);
            log("TCP mode deactivated due to FSW activation", "info");
        }
        targetSectionWrapper.classList.remove("hidden");
        manualWrapper.classList.add("hidden");
        decryptSecretKeyInput.classList.add("hidden");
        const currentPath = targetDirDisplay.textContent.trim();     
        if (currentPath === "Not set" || currentPath === "") {
            fswToggle.checked = false; 
            fswToggleLabel.textContent = "Disabled";
            Swal.fire({
                icon: "info",
                title: "Action Required",
                text: "Molim Vas kliknite dugme 'Browse' da bi ste izabrali Target direktorijum koji zelite da pratite.",
                confirmButtonColor: '#2b0f45',
                confirmButtonText: "Razumem"
            });
            return; 
        }
        const currentKey = encryptSecretKeyInput.value.trim();
        if (!currentKey) {
            fswToggle.checked = false; 
            fswToggleLabel.textContent = "Disabled";
            Swal.fire({
                icon: "warning",
                title: "Ključ nedostaje",
                text: "Morate uneti ključ za enkripciju pre nego što aktivirate FSW mehanizam!",
                confirmButtonColor: '#2b0f45'
            });
            return; 
        }
    } else {
        targetSectionWrapper.classList.add("hidden");
        manualWrapper.classList.remove("hidden");
        decryptSecretKeyInput.classList.remove("hidden");
    }

    fswToggle.disabled = true;
    try {
        const result = await ipcRenderer.invoke("toggle-fsw", isChecked);
        
        if (!result || result.error) {
            fswToggle.checked = false;
            fswToggleLabel.textContent = "Disabled";
            log(result?.error || "FSW Error", "error");
            
            Swal.fire({ 
                icon: "error",
                title: "Incomplete Configuration",
                text: result?.error || "Error during activation."
            });
        } else {
            fswToggleLabel.textContent = result.enabled ? "Enabled" : "Disabled";
            
            if (result.enabled) {
                const currentPath = targetDirDisplay.textContent.trim();
                log(`FSW Watcher enabled on: ${currentPath}`, "success");
                setTimeout(() => {
            targetDirDisplay.textContent = "Not set";
            encryptSecretKeyInput.value = "";
            fswToggle.checked = false;
            fswToggleLabel.textContent = "Disabled";
            targetSectionWrapper.classList.add("hidden");
            manualWrapper.classList.remove("hidden");
            decryptSecretKeyInput.classList.remove("hidden");
            fswToggle.checked = false; 
            
            log("Sistem is reset automaticly.", "info");
        }, 3000);
            }
        }
    } catch (err) {
        fswToggle.checked = false;
        fswToggleLabel.textContent = "Disabled";
    } finally {
        fswToggle.disabled = false;
    }
});
fswAlgorithmSelect.addEventListener("change", async () => {
    const selectedAlgo = fswAlgorithmSelect.value;
    
    try {
        const success = await ipcRenderer.invoke("set-fsw-algorithm", selectedAlgo);
        if (success) {
            log(`FSW algoritam changed to: ${selectedAlgo}`, "info");
                        const Toast = Swal.mixin({
                toast: true,
                position: 'top-end',
                showConfirmButton: false,
                timer: 2000,
                timerProgressBar: true
            });
            Toast.fire({
                icon: 'success',
                title: `Algorithm: ${selectedAlgo}`
            });
        }
    } catch (err) {
        log("Error changing FSW algorithm: " + err.message, "error");
    }
});
async function updateFSWStatus() {
    try {
        const status = await ipcRenderer.invoke("get-fsw-status");
        const config = await ipcRenderer.invoke("get-config");
        targetDirDisplay.textContent = status.targetDirectory || "Not set";
        encryptedDirDisplay.textContent = status.encryptedDirectory || "Not set";
        decryptedDirDisplay.textContent = status.decryptedDirectory || "Not set";
        fswToggle.checked = status.enabled;
        fswToggleLabel.textContent = status.enabled ? "Enabled" : "Disabled";
        if (status.enabled) {
            targetSectionWrapper.classList.remove("hidden");
        } else {
            targetSectionWrapper.classList.add("hidden");
        }
        if (config.fswAlgorithm) {
            fswAlgorithmSelect.value = config.fswAlgorithm;
        }
        if (config.serverAlgorithm) {
            serverAlgorithmSelect.value = config.serverAlgorithm;
        }
        if (config.tcpHost) {
            clientHostInput.value = config.tcpHost;
        }
        if (config.tcpPort) {
            clientPortInput.value = config.tcpPort.toString();
            serverPortInput.value = config.tcpPort.toString();
        }
        if (config.encryptSecretKey) {
            encryptSecretKeyInput.value = "";
        }
        if (config.decryptSecretKey) {
            decryptSecretKeyInput.value = "";
        }
    }
    catch (error) {
    }
}



//Clear
clearDirsBtn.addEventListener("click", async () => {
    const tDir = document.getElementById("targetDirDisplay");
    const eDir = document.getElementById("encryptedDirDisplay");
    const dDir = document.getElementById("decryptedDirDisplay");
    const isEncryptedEmpty = !eDir || eDir.innerText.trim() === "Not set" || eDir.innerText.trim() === "";
    const isDecryptedEmpty = !dDir || dDir.innerText.trim() === "Not set" || dDir.innerText.trim() === "";
    const isTargetEmpty = !tDir || tDir.innerText.trim() === "Not set" || tDir.innerText.trim() === "";
    if (isEncryptedEmpty && isDecryptedEmpty && isTargetEmpty) {
        return Swal.fire({
            icon: "warning",
            title: "Polja su  prazna",
            text: "Morate prvo postaviti putanje da biste ih obrisali.",
            confirmButtonText: "U redu"
        });
    }
    if (eDir) eDir.innerText = "Not set";
    if (dDir) dDir.innerText = "Not set";
    if (tDir) tDir.innerText = "Not set";
    try {
        await ipcRenderer.invoke("set-encrypted-directory", null).catch(e => console.log("Backend encrypted error ignorisan"));
        await ipcRenderer.invoke("set-decrypted-directory", null).catch(e => console.log("Backend decrypted error ignorisan"));
        await ipcRenderer.invoke("set-target-directory", null).catch(e => console.log("Backend target error ignorisan"));
        
        if (typeof updateFSWStatus === "function") await updateFSWStatus();
        
        if (typeof fswToggle !== 'undefined') fswToggle.checked = false;
        if (typeof fswToggleLabel !== 'undefined') fswToggleLabel.textContent = "Disabled";

        Swal.fire({
            icon: "success",
            text: "Putanje su uspesno obrisane",
            confirmButtonText: "OK"
        });
    } catch (err) {
        console.error("Error clearing directories:", err);
    }
});



// Directory selection
selectTargetDir.addEventListener("click", async () => {
    const path = await ipcRenderer.invoke("choose-directory", "Select Target Directory");
    
    if (path) {
        targetDirDisplay.textContent = path;
        await ipcRenderer.invoke("set-target-directory", path);
        log(`Target directory set: ${path}`, "success");
    }
});
selectEncryptedDir.addEventListener("click", async () => {
    log("Selecting encrypted directory...", "info");
    try {
        const result = await ipcRenderer.invoke("choose-directory", "Choose Encrypted Files Directory");
        if (result) {
            await ipcRenderer.invoke("set-encrypted-directory", result);
            log(`Encrypted directory set to: ${result}`, "info");
            await updateFSWStatus();
        }
    }
    catch (error) {
        log("Error selecting encrypted directory", "error");
    }
});
selectDecryptedDir.addEventListener("click", async () => {
    log("Selecting decrypted directory...", "info");
    try {
        const result = await ipcRenderer.invoke("choose-directory", "Choose Decrypted Files Directory");
        if (result) {
            await ipcRenderer.invoke("set-decrypted-directory", result);
            log(`Decrypted directory set to: ${result}`, "info");
            await updateFSWStatus();
        }
    }
    catch (error) {
        log("Error selecting decrypted directory", "error");
    }
});



//TCP Toggle
tcpMasterToggle.addEventListener("change", () => {
    if (tcpMasterToggle.checked) {
        tcpClientSection.classList.remove("hidden");
        tcpServerSection.classList.remove("hidden");
        if (manualWrapper) manualWrapper.classList.add("hidden");
        if (targetSectionWrapper) targetSectionWrapper.classList.add("hidden");
        if(clearDirsBtn) clearDirsBtn.classList.add("hidden");
        selectedFile = null;
        selectedEncryptedFile = null;
        updateEncryptFileStatus(null);
        updateDecryptFileStatus(null);
        if (fswToggle.checked) {
            fswToggle.checked = false;
            fswToggleLabel.textContent = "Disabled";
        }
        tcpMasterToggleLabel.textContent = "Online";
        tcpMasterToggleLabel.style.color = "#60a5fa";
        log("TCP mod activated", "info");
    } else {
        tcpClientSection.classList.add("hidden");
        tcpServerSection.classList.add("hidden");
        if (manualWrapper) manualWrapper.classList.remove("hidden");
        if(clearDirsBtn) clearDirsBtn.classList.remove("hidden");
        selectedTcpFile = null;
        updateTcpFileStatus(null);
        tcpMasterToggleLabel.textContent = "Offline";
        tcpMasterToggleLabel.style.color = ""; 
        log("TCP mod deactivated", "info");
    }
});
clientHostInput.addEventListener("change", async () => {
    try {
        const port = parseInt(clientPortInput.value) || 3000;
        await ipcRenderer.invoke("set-tcp-config", clientHostInput.value, port);
    }
    catch (error) {
        log("Error setting TCP host", "error");
    }
});
clientPortInput.addEventListener("change", async () => {
    try {
        const port = parseInt(clientPortInput.value);
        if (port >= 1024 && port <= 65535) {
            await ipcRenderer.invoke("set-tcp-config", clientHostInput.value, port);
        }
        else {
            log("Port must be between 1024 and 65535", "error");
            clientPortInput.value = "3000";
        }
    }
    catch (error) {
        log("Error setting TCP port", "error");
    }
});
serverPortInput.addEventListener("change", async () => {
    const port = parseInt(serverPortInput.value);
    if (port < 1024 || port > 65535) {
        log("Port must be between 1024 and 65535", "error");
        serverPortInput.value = "3000";
    }
});
chooseTcpFile.addEventListener("click", async () => {
    try {
        const result = await ipcRenderer.invoke("choose-file");
        if (result) {
            selectedTcpFile = result;
            updateTcpFileStatus(selectedTcpFile);
            log(`TCP file selected: ${result.name}`, "info");
        }
    }
    catch (error) {
        log("Error selecting TCP file", "error");
    }
});
sendFileBtn.addEventListener("click", async () => {
    
    if (!selectedTcpFile) {
        log("Error: You haven't selected a file!", "error");
        return;
    }
    const host = clientHostInput.value.trim() || "127.0.0.1";
    const port = parseInt(clientPortInput.value) || 3000;
    const algorithm = tcpAlgorithmSelect.value;
    log(`Attempting to send: ${selectedTcpFile.name} to ${host}:${port}...`, "info");

    try {
        const result = await ipcRenderer.invoke("send-tcp-file", host, port, selectedTcpFile.path, algorithm);
        if (result && result.success) {
            log("File sent successfully!", "success");
        } else {
            log("Sending failed (Backend returned false)", "error");
        }
    } catch (error) {
        log(`Critical error: ${error.message}`, "error");
    }
});
startServerBtn.addEventListener("click", async () => {
    const port = parseInt(serverPortInput.value) || 3000;
    try {
        const result = await ipcRenderer.invoke("start-tcp-server", port);
        if (result.success) {
            console.log("Stigao success sa backenda!");
            log(`Local status: Server command sent to port ${port}`, "success");
            startServerBtn.classList.add("hidden");
            stopServerBtn.classList.remove("hidden");
        }
    } catch (err) {
        log("Error invoking handler: " + err.message, "error");
    }
});
stopServerBtn.addEventListener("click", async () => {
    try {
        const result = await ipcRenderer.invoke("stop-tcp-server");
        if (result.success) {
            stopServerBtn.classList.add("hidden");
            startServerBtn.classList.remove("hidden");
        }
    }
    catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        log(`Failed to stop server: ${errorMessage}`, "error");
    }
});



// Secret Key Event Listeners
encryptSecretKeyInput.addEventListener("change", async () => {
    const newKey = encryptSecretKeyInput.value.trim();
    try {
        await ipcRenderer.invoke("set-encrypt-secret-key", newKey);
        log("Encrypt secret key updated", "success");
    }
    catch (error) {
        log("Error setting encrypt secret key", "error");
    }
});
decryptSecretKeyInput.addEventListener("change", async () => {
    const newKey = decryptSecretKeyInput.value.trim();
    try {
        await ipcRenderer.invoke("set-decrypt-secret-key", newKey);
        log("Decrypt secret key updated", "success");
    }
    catch (error) {
        log("Error setting decrypt secret key", "error");
    }
});



//History
function initHistory() {
    const savedHistory = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    renderHistory(savedHistory);
}
function renderHistory(history) {
    recentList.innerHTML = history.length === 0 
        ? '<li class="py-2 text-center text-gray-500 opacity-50 italic">No recent activity</li>' 
        : '';
    history.forEach(item => {
        let colorClass = "text-primary-500"; 
        if (item.action.includes("DECRYPT")) colorClass = "text-blue-400";
        if (item.action.includes("AUTO")) colorClass = "text-purple-400";
        if (item.action.includes("SENT")) colorClass = "text-orange-400";
        const li = document.createElement('li');
        li.className = 'py-2 flex justify-between items-center border-b border-primary-500/10 last:border-0 hover:bg-white/5 transition-colors px-2 rounded group';
        li.innerHTML = `
            <div class="flex flex-col overflow-hidden">
                <span class="text-[10px] font-bold ${colorClass} tracking-tighter">${item.action}</span>
                <span class="truncate max-w-[140px] text-xs opacity-80 group-hover:opacity-100 transition-opacity">${item.fileName}</span>
            </div>
            <span class="text-[9px] text-gray-500 font-sans">${item.timestamp}</span>
        `;
        recentList.appendChild(li);
    });
}
function addToHistory(action, fileName) {
    const history = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    
    const newItem = {
        action: action.toUpperCase(), 
        fileName: fileName,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    history.unshift(newItem);
    const limitedHistory = history.slice(0, 10);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(limitedHistory));
    renderHistory(limitedHistory);
}
clearHistoryBtn.addEventListener('click', () => {
    Swal.fire({
        title: 'Da li ste sigurni da zelite da izbrisete istoriju?',
        text: "Ovo ce zauvek obrisati vase logove",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#2b0f45', 
        cancelButtonColor: '#ff2fdc',
        confirmButtonText: 'Da!' 
    }).then((result) => {
        if (result.isConfirmed) {
            localStorage.removeItem(STORAGE_KEY);
            renderHistory([]);
            Swal.fire({
                title: 'Ocisceno!',
                text: 'Vasa istorija je uspesno obrisana.',
                icon: 'success',
                timer: 1500
            });
        }
    });
});
initHistory();
const helpIcon = document.getElementById('helpIcon'); 
const helpText = document.getElementById('helpText'); 
const infoIconUrl = "E:/za flesku/faks/IV godina/zastita/ZASTITA INFORMACIJA/slike/manual.png";
const closeIconUrl = "E:/za flesku/faks/IV godina/zastita/ZASTITA INFORMACIJA/slike/reset.png";

//Help
helpBtn.addEventListener('click', () => {
    if (instructions.style.display === 'none' || instructions.style.display === '') {
        updateInstructions(algoSelect.value);
        instructions.style.display = 'block';
        instructions.style.marginTop = "15px";   
        instructions.style.marginBottom = "5px"; 
        instructions.style.borderRadius = "12px";
        helpIcon.src = closeIconUrl;
        helpText.innerText = 'Zatvori uputstvo';
    } else {
        instructions.style.display = 'none';
        helpIcon.src = infoIconUrl;
        helpText.innerText = 'Kako koristiti?';
        helpBtn.style.borderColor = ""; 
    }
});
algoSelect.addEventListener('change', (e) => {
    if (instructions.style.display === 'block') {
        updateInstructions(e.target.value);
    }
});
function updateInstructions(algo) {
    const title = document.getElementById('instr-title');
    const list = document.getElementById('instr-list');
    const content = {
        'cfb': {
            title: '💡 CFB Mod (Cipher Feedback)',
            bg: 'linear-gradient(135deg, #0f1a2b, #0088ff)', 
            items: [
                'Simetrični algoritam: Ključevi moraju biti identični.',
                'Automatski dodaje 16 bajtova (IV) na početak fajla.',
                'Greška u jednom bajtu kvari sve naredne bajtove.'
            ]
        },
        'a5': {
            title: '📱 A5/2 Algoritam',
            bg: 'linear-gradient(135deg, #2b0f45, #00f5ff)',
            items: [
                'Stream Cipher (LFSR) korišćen u mobilnim mrežama.',
                'Zahteva preciznu sinhronizaciju i specifičan ključ.',
                'Dizajniran za brzu enkripciju glasa u realnom vremenu.'
            ]
        },
        'doubleTransposition': {
            title: '🧩 Double Transposition',
            bg: 'linear-gradient(135deg, #0f1a2b, #ff2fdc)',
            items: [
                'Šifra permutacije: Slova samo menjaju mesta u matrici.',
                'Ključ određuje redosled mešanja redova i kolona.',
                'Ne menja same karaktere, već samo njihov raspored.'
            ]
        }
    };

    const data = content[algo];
    if (data) {
        instructions.style.background = data.bg;
        instructions.style.border = "1px solid #1f3b5c"; 
        title.innerHTML = data.title;
        title.style.color = "#00ffff"; 
        list.innerHTML = data.items.map(item => `<li style="margin-bottom: 5px;">${item}</li>`).join('');
    }
}


//Hash
btnMd5.addEventListener('click', async () => {
    try {
        const fileToHash = selectedFile || selectedEncryptedFile || selectedTcpFile;
        if (!fileToHash || !fileToHash.path) {
            Swal.fire({
                icon: 'warning',
                title: 'Nema fajla',
                text: 'Molimo vas prvo izaberite fajl (Encrypt ili Decrypt sekcija).'
            });
            return;
        }

        log(`Calculating MD5 for: ${fileToHash.name}...`, "info");
        const hash = await ipcRenderer.invoke("calculate-md5", fileToHash.path);
        if (md5Display) {
            md5Display.innerText = hash;
            md5Display.classList.remove('opacity-50');
            md5Display.classList.add('text-primary-500', 'font-mono');
        }
        addToHistory('MD5 HASH', fileToHash.name);
        log(`MD5: ${hash}`, "success");

    } catch (err) {
        console.error("Eror MD5:", err);
        log("Error while generating MD5 hash", "error");
    }
});

//Metaheader
ipcRenderer.on("display-metadata", (event, metadata) => {
    Swal.fire({
        title: '<strong style="color:#2c3e50">Metadata Header Detected</strong>',
        icon: 'info',
        html: `
            <div style="text-align: left; background: #f8f9fa; padding: 15px; border-radius: 8px; font-family: monospace;">
                <p><b>Original Name:</b> ${metadata.fileName}</p>
                <p><b>File Size:</b> ${metadata.fileSize} bytes</p>
                <p><b>Created At:</b> ${new Date(metadata.createdAt).toLocaleString()}</p>
                <p><b>Algorithm:</b> ${metadata.encryptionAlgorithm}</p>
                <p><b>Hash Algo:</b> ${metadata.hashAlgorithm || 'MD5'}</p>
                <p style="word-break: break-all;"><b>Original MD5:</b> <span style="color:#d35400">${metadata.originalHash}</span></p>
            </div>
        `,
        showCloseButton: true,
        confirmButtonText: 'Continue',
        confirmButtonColor: '#2b0f45', 
    });
});
