import { A52 } from "../algorithms/a52";
import { DoubleTransposition } from "../algorithms/doubleTransposition";
import { CFB } from "../algorithms/cfb";
import { ApplicationState } from "../classes/ApplicationState";
import { MD5 } from "../algorithms/md5";

export function a52Encrypt(data: Buffer): Buffer {
  const a52 = new A52();
  const defaultFrame = 0x21;
  //  const defaultFrame = frame ?? 0x21;
  // ako nnije rucno namesten onda se koristi default frame, a ako jeste onda se koristi prosledjeni frame
  let rawKey = Buffer.from(ApplicationState.encryptSecretKey);
  let finalKey = new Uint8Array(8).fill(0);
    for (let i = 0; i < Math.min(rawKey.length, 8); i++) {
    finalKey[i] = rawKey[i];
  }
  const dataArray = new Uint8Array(data);
  const encrypted = a52.encrypt(dataArray, finalKey, defaultFrame);
  return Buffer.from(encrypted);
}
export function a52Decrypt(data: Buffer): Buffer {
 const a52 = new A52();
  const defaultFrame = 0x21;
  let rawKey = Buffer.from(ApplicationState.decryptSecretKey);
  let finalKey = new Uint8Array(8).fill(0);
  for (let i = 0; i < Math.min(rawKey.length, 8); i++) {
    finalKey[i] = rawKey[i];
  }
  const dataArray = new Uint8Array(data);
  const decrypted = a52.decrypt(dataArray, finalKey, defaultFrame);
  return Buffer.from(decrypted);
}
export function doubleTranspositionEncrypt(data: Buffer): Buffer {
  const dt = new DoubleTransposition();
  const dataArray = new Uint8Array(data);
  const key = ApplicationState.encryptSecretKey;
  const encrypted = dt.encrypt(dataArray, key);
  return Buffer.from(encrypted);
}
export function doubleTranspositionDecrypt(data: Buffer): Buffer {
  const dt = new DoubleTransposition();
  const dataArray = new Uint8Array(data);
  const key = ApplicationState.decryptSecretKey;
  const decrypted = dt.decrypt(dataArray, key);
  return Buffer.from(decrypted);
}
export function cfbEncrypt(data: Buffer): Buffer {
    const cfb = new CFB(ApplicationState.encryptSecretKey);
    return cfb.encrypt(data);
}

export function cfbDecrypt(data: Buffer): Buffer {
    const cfb = new CFB(ApplicationState.decryptSecretKey);
    return cfb.decrypt(data);
}

export function md5Encrypt(data: Buffer): string {
  const dataBuffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
  if (!dataBuffer || dataBuffer.length === 0) {
    return "d41d8cd98f00b204e9800998ecf8427e"; 
  }
  try {
    return MD5.hash(dataBuffer);
  } catch (error) {
    console.error("MD5 error:", error);
    return "";
  }
}
export function md5Decrypt(data: Buffer): string {
  return md5Encrypt(data); 
}