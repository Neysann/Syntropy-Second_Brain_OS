import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.syntropy.os',
  appName: 'Syntropy OS',
  webDir: 'out',
  android: {
    backgroundColor: '#0f1016',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
