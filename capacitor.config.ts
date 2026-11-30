import type { CapacitorConfig } from '@capacitor/cli';

const isLanDebug = process.env.CAPACITOR_LOCAL_DEV === 'true';

const config: CapacitorConfig = {
  appId: 'ru.company.babichchat',
  appName: 'Babich Chat',
  webDir: 'dist/babich-chat-mobile/browser',
  server: {
    androidScheme: isLanDebug ? 'http' : 'https'
  }
};

export default config;
