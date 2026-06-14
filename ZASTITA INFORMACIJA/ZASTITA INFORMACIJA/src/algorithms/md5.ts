export class MD5 {
    //koliko se bitovi rotiraju u svakom krugu
    //koliko u kojo rundi da sifrujemo podatke
    private static readonly S = [
        7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
        5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
        4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
        6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
    ];
    //konstante dobijene iz sinus funkcije
    //da bi hes bio slucaj i nepredvidiv
    private static readonly K = Array.from({ length: 64 }, (_, i) => 
        Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0
    );
    //rotacija ulevo i sabiranje su osnovne operacije 
    //da mala promena u fajlu bas promeni hes
    private static rotl = (x: number, s: number) =>
         (x << s) | (x >>> (32 - s));
    public static hash(buffer: Buffer): string {
        //4 registra koji se stalno menaju tokom hesiranja
        let [a, b, c, d] = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
        //duzina oridjidji fajla
        const bitLen = buffer.length * 8;
        //svi podaci da budu deljivi sa 64 bajta
        //dodajemo padding - prvo 0x80, zatim nule, a na kraju 64 bita za duzinu
        const padding = Buffer.alloc(((buffer.length + 8) >> 6 << 6) + 64 - buffer.length);
        padding[0] = 0x80; // 1000000
        //na upisdujemo duzinu fajla na kraj paddinga kao 64 bitni broj little endian
        padding.writeUInt32LE(bitLen, padding.length - 8);
        const data = Buffer.concat([buffer, padding]);
        for (let i = 0; i < data.length; i += 64) {
            //delimo blok od 64 bajta na 16 reci od po 32 bita = 512 blokovi
            const M = Array.from({ length: 16 }, (_, j) => data.readInt32LE(i + j * 4));
            //pomocne promenljive za uzimanje trenutne vrednosti registra
            let [A, B, C, D] = [a, b, c, d];
            //da svaki blok operacija prolazi kroz 64 koraka
            for (let j = 0; j < 64; j++) {
                let f, g;
        
                if (j < 16) 
                    { 
                        f = (B & C) | (~B & D);
                        g = j;
                    }
                else if (j < 32)
                    {
                        f = (D & B) | (~D & C);
                        g = (5 * j + 1) % 16; 
                    }
                else if (j < 48) 
                    {
                        f = B ^ C ^ D; 
                        g = (3 * j + 5) % 16; 
                    }
                else {
                        f = C ^ (B | ~D); 
                        g = (7 * j) % 16;
                     }
                //mesamo registre sa K, podaticima i rotiramo ih
                const temp = D;
                D = C;
                C = B;
                B = (B + MD5.rotl(A + f + MD5.K[j] + M[g], MD5.S[j])) | 0;
                A = temp;
            }
            //nakon 64 operacije dodajemo rezultat trenutnog bloka na predhodno stanje
            a = (a + A) | 0; b = (b + B) | 0; c = (c + C) | 0; d = (d + D) | 0;
        }
        return Buffer.from(new Uint32Array([a, b, c, d]).buffer).toString('hex');
    }
}