import { A52 } from "./a52";

export class CFB {
    private a52: A52;
    private key: Uint8Array;
    private iv: Uint8Array;
    private frame: number = 0x21;

    constructor(key: string) {
        this.a52 = new A52();
        const rawKey = Buffer.from(key);
        this.key = new Uint8Array(8).fill(0);
        for (let i = 0; i < Math.min(rawKey.length, 8); i++) {
            this.key[i] = rawKey[i];
        }
        this.iv = new Uint8Array(8).fill(0x0); 
    }
    //plaintext XOR keystream -> ciphertext
    public encrypt(data: Buffer): Buffer {
        const result = new Uint8Array(data.length);
        let shiftRegister = new Uint8Array(this.iv);
        for (let i = 0; i < data.length; i++) {
            const mask = this.a52.encrypt(shiftRegister, this.key, this.frame)[0];
            result[i] = data[i] ^ mask;
            for (let j = 0; j < 7; j++) 
            shiftRegister[j] = shiftRegister[j + 1];
            shiftRegister[7] = result[i];
        }
        return Buffer.from(result);
    }
    //ciphertext XOR keystream -> plaintext
    public decrypt(data: Buffer): Buffer {
        const result = new Uint8Array(data.length);
        let shiftRegister = new Uint8Array(this.iv);
        for (let i = 0; i < data.length; i++) {
            const mask = this.a52.decrypt(shiftRegister, this.key, this.frame)[0];
            result[i] = data[i] ^ mask;
            const receivedCiphertext = data[i];
            for (let j = 0; j < 7; j++)
            shiftRegister[j] = shiftRegister[j + 1];
            shiftRegister[7] = receivedCiphertext;
        }
        return Buffer.from(result);
    }
}