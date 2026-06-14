export class DoubleTransposition {
  constructor() {}
  private getColumnOrder(key: string): number[] {
    //'c',5 , 'j',3 , 'K',1 , 'l',2 , 'u',4
    const arr = key.split("").map((character, idx) => ({ ch: character, idx }));
    // Stabilno sortiranje po karakterima ključa  
    arr.sort((a, b) => {
      //a ide pre b
      if (a.ch < b.ch) return -1;
      //a ide posle b
      if (a.ch > b.ch) return 1;
    return a.idx - b.idx; // Ako su karakteri isti, ne menjamo (a-a)
    });
    //iz sortiranog niza uzimamo originalne indekse kolona
    return arr.map((x) => x.idx);
  }
  private makeMatrix(message: Uint8Array, key: string): Uint8Array[] {
    const cols = key.length;
    const rows = Math.ceil(message.length / cols);
    //inicijalziacja matrice sa nulama  
    const matrix: Uint8Array[] = Array.from({ length: rows }, () =>
      new Uint8Array(cols).fill(0) 
    );
    let k = 0;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        //prolazimo kroz poruku
        //popunnjavmao do duzine poruke
        if (k < message.length) {
          matrix[i][j] = message[k++];
        }
      }
    }
    return matrix;
  }
 
  //redosled po kljucu - enkripcija
  // matrica - u sifru
  private permuteColumns(matrix: Uint8Array[], key: string): Uint8Array {
    //'c',5 , 'j',3 , 'K',1 , 'l',2 , 'u',4
    const order = this.getColumnOrder(key);
    const rows = matrix.length;
    const cols = key.length;
    //prazan niz
    const result = new Uint8Array(rows * cols);
    let current = 0;
    for (let j = 0; j < order.length; j++) {
    let idx = order[j]; 
    for (let i = 0; i < rows; i++) {
        result[current++] = matrix[i][idx];
      }
    }
    return result;
  }
  //vracamo originalna mesta kolona - ponistavamo permutaciju - dekripcija
  //cipter sadrzi bajtove sifre koji nisu rasporedjeni po kolonama
  //sfra u matricu
  private inversePermute(cipher: Uint8Array, key: string): Uint8Array {
    const cols = key.length;
    const rows = Math.ceil(cipher.length / cols);
     //'c',5 , 'j',3 , 'K',1 , 'l',2 , 'u',4
    const order = this.getColumnOrder(key);
    const matrix: Uint8Array[] = Array.from({ length: rows }, () => new Uint8Array(cols));
    let k = 0;
    //popunjvamo kolonu matrice iz sifre
    for (let j= 0; j < order.length; j++) {
      let idx = order[j];
      for (let i = 0; i < rows; i++) {
        if (k < cipher.length) {
          matrix[i][idx] = cipher[k++];
        }
      }
    }
    //linearizujemo matricu da dobijemo originalnu poruku
    //matrica u sifru
    const result = new Uint8Array(rows * cols);
    let current = 0;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        result[current++] = matrix[i][j];
      }
    }
    return result;
  }

  public encrypt(message: Uint8Array, key: string): Uint8Array {
    const m1 = this.makeMatrix(message, key);
    const firstPass = this.permuteColumns(m1, key);
    const m2 = this.makeMatrix(firstPass, key);
    return this.permuteColumns(m2, key);
  }

  public decrypt(cipher: Uint8Array, key: string, originalLength?: number): Uint8Array {
    const firstInverse = this.inversePermute(cipher, key);
        const secondInverse = this.inversePermute(firstInverse, key);
        //ako znamo originalnu duzinu ne moramo da vracamo padidng
        if (originalLength !== undefined) {
          //trimujemo padding
        return secondInverse.slice(0, originalLength);
    }
    return secondInverse;
  }
}