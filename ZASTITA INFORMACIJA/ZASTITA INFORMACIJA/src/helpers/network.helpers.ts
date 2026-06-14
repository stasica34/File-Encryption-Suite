export async function getLocalIPAddress(): Promise<string> {
  return new Promise((resolve) => {
    // Uvozimo 'networkInterfaces' funkciju iz ugrađenog Node.js 'os' modula
    const { networkInterfaces } = require("os");
    // Pozivamo funkciju da dobijemo listu svih mreznih kartica i konekcija na sistemu
    const nets = networkInterfaces();
    // Prolazimo kroz imena svih mreznih interfejsa (npr. 'WiFi', 'Ethernet', 'lo0')
    for (const name of Object.keys(nets)) {
      // Svaki interfejs može imati više adresa, pa prolazimo kroz svaku od njih
      for (const net of nets[name]) {
        // Trazimo adresu koja je IPv4 tipa i koja nije lokalna
        if (net.family === "IPv4" && !net.internal) {
          // Cim pronadjemo prvu validnu lokalnu IP adresu, saljemo je nazad kroz resolve
          resolve(net.address);
          // Prekidamo funkciju jer smo nasli ono što nam treba
          return;
        }
      }
    }
    //AKo ne nadjemo nista, onda localhost
    resolve("127.0.0.1");
  });
}