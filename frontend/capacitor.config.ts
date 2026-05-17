import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.agrismart.app',
  appName: 'AgriSmart',
  webDir: 'dist',
  server: {
    cleartext: true
  }
};

export default config;
