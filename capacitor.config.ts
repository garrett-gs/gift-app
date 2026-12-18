import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.garrettschmidt.giftapp',
  appName: 'GIFT',
  webDir: 'capacitor-www',
  server: {
    // Point to the live Vercel URL so we get server-side features
    url: 'https://gift-app-lyart.vercel.app',
    cleartext: false,
    // Shown instead of a blank white screen when the site can't be loaded
    // (no signal, network hiccup). Lives in capacitor-www/.
    errorPath: 'error.html',
  },
};

export default config;
