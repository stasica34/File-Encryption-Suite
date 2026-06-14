export class A52 {
    //Maska za shift registre
    //19 bita
    private static readonly R1MASK = 0x07ffff;
    //22 bita
    private static readonly R2MASK = 0x3fffff;
    //23 bita
    private static readonly R3MASK = 0x7fffff;
    //17 bita
    private static readonly R4MASK = 0x01ffff; 

    //Kontrolne tacke
    //R4 Bit koji kontrolise shift svakog registra
    //bit 10
    private static readonly R4TAP1 = 0x000400;
    //bit 3
    private static readonly R4TAP2 = 0x000008; 
    //bit 7
    private static readonly R4TAP3 = 0x000080; 
    constructor() {}

    //pravimo parnost npr za 32bitnu rec
    //suma bitova je moduo 2
    private parity(x: number): number {
        x ^= x >> 16;
        x ^= x >> 8;
        x ^= x >> 4;
        x ^= x >> 2;
        x ^= x >> 1;
        return x & 1; //dobijamo samo 1 bit na kraj
    }

    //ucitamo poslednji bit iz frame i jedan bit iz svakog registra bude na 1
    private clockOneRegister(reg: number, mask: number, taps: number, loadedBit: number): number {
        const t = reg & taps; //bit povratne sprege
        reg = (reg << 1) & mask; //shift i uklananje najstarijeg bita
        reg |= this.parity(t);
        reg |= loadedBit; //poslednji bit, tako reci uvek ce biti 1
        return reg;
    }
    //vrati 1 ako najmanje 2 parementra nisu 0
    private getMajority(w1: number, w2: number, w3: number): number {
        let sum = 0;
        if(w1 !== 0 ) sum++;
        if(w2 !== 0 ) sum++;
        if(w3 !== 0 ) sum++;
        if (sum >= 2) return 1;
        else return 0;
    }
    //svi bitovi na 0
    private R1 = 0; 
    private R2 = 0; 
    private R3 = 0;
    private R4 = 0;
    //kasnjenje izlaznog bita za jedan ciklus
    private delaybit = 0;
    //clockokujemo dva ili tri registra na osvou njihovog
    //kontrolnog bita
    // ako je r4 == maj(sum(ri))
    private step(forceAll: number, loaded: number): void {
        const maj = this.getMajority(
            this.R4 & A52.R4TAP1,
            this.R4 & A52.R4TAP2,
            this.R4 & A52.R4TAP3
        );
        if (forceAll || ((this.R4 & A52.R4TAP1) !== 0) === (maj === 1)) {
            this.R1 = this.clockOneRegister(this.R1, A52.R1MASK, 0x072000, loaded << 15);
        }
        if (forceAll || ((this.R4 & A52.R4TAP2) !== 0) === (maj === 1)) {
            this.R2 = this.clockOneRegister(this.R2, A52.R2MASK, 0x300000, loaded << 16);
        }
        if (forceAll || ((this.R4 & A52.R4TAP3) !== 0) === (maj === 1)) {
            this.R3 = this.clockOneRegister(this.R3, A52.R3MASK, 0x700080, loaded << 18);
        }
        this.R4 = this.clockOneRegister(this.R4, A52.R4MASK, 0x010800, loaded << 10);
    }
    private getNextBit(): number {
        const topBits = ((this.R1 >> 18) ^ (this.R2 >> 21) ^ (this.R3 >> 22)) & 0x01;
        //izlaz iz predhodnog ciklusa
        const nowBit = this.delaybit;
        this.delaybit = topBits ^
            this.getMajority(this.R1 & 0x8000, (~this.R1) & 0x4000, this.R1 & 0x1000) ^
            this.getMajority((~this.R2) & 0x10000, this.R2 & 0x2000, this.R2 & 0x200) ^
            this.getMajority(this.R3 & 0x40000, this.R3 & 0x10000, (~this.R3) & 0x2000);
        return nowBit;
    }
    //key setup da bi prihvatilo 64 bitni kljuc i 22 bitni ram
    private setup(key: Uint8Array, frame: number): void {
        this.R1 = this.R2 = this.R3 = this.R4 = 0;
        this.delaybit = 0;
        // Ključ (64 bita)
        for (let i = 0; i < 64; i++) {
            this.step(1, 0);
            //ako je do <64 uzimamamo 8 bajta
            //racunamo i bajt koji radimo i bit
            const keyBit = (key[Math.floor(i / 8)] >> (i & 7)) & 1;
            this.R1 ^= keyBit;
            this.R2 ^= keyBit; 
            this.R3 ^= keyBit; 
            this.R4 ^= keyBit;
        }
        // Frame (22 bita)
        for (let i = 0; i < 22; i++) {
            const loaded = (i === 21) ? 1 : 0;
            this.step(1, loaded);
            const frameBit = (frame >> i) & 1;
            this.R1 ^= frameBit; 
            this.R2 ^= frameBit; 
            this.R3 ^= frameBit; 
            this.R4 ^= frameBit;
        }
        //znaci da se metoda pozove 100 puta, i uradi 0,0,
        //ne radimo shift nit loaded bit,
        //da bi promesali sve sa maj
        for (let i = 0; i < 100; i++) 
            this.step(0, 0);
        this.getNextBit(); 
    }
    public encrypt(data: Uint8Array, key: Uint8Array, frame: number = 0): Uint8Array {
        this.setup(key, frame);
        const result = new Uint8Array(data.length);
        //prolazmo za svaki bajt ulaznih podataka
        for (let i = 0; i < data.length; i++) {//bajtovi Uit
            let keystreamByte = 0;
            //prolazimo kroz svaki bit
            for (let bit = 0; bit < 8; bit++) {//bitovi
                this.step(0, 0);//vg
                //vracamo rezultat 0 ili 1
                //i bshift za poziciju bita
                //na kraj or
                keystreamByte |= (this.getNextBit() << bit);
            }
            //nakon poslednje itracije dobijamo 
            //zakljucan bajt 
            ///xor ulazni bajt sa keybajtom
            //da dobijemo zakljucani bajt
            result[i] = data[i] ^ keystreamByte;
        }
        return result;
    }
    //
    public decrypt(data: Uint8Array, key: Uint8Array, frame: number = 0): Uint8Array {
        return this.encrypt(data, key, frame);
    }
}