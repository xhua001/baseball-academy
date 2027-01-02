import type { CapacitorConfig } from '@capacitor/cli';

import channel from './taptap.channel.json';

const config: CapacitorConfig = {
  appId: 'com.aceacademy.baseball',
  appName: '青春全垒打：棒球学院物语',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#0f2942',
  },
  ios: {
    contentInset: 'never',
    scrollEnabled: false,
    backgroundColor: '#0f2942',
    allowsLinkPreview: false,
    preferredContentMode: 'mobile',
  },
  server: {
    androidScheme: 'https',
  },
};

const trial: CapacitorConfig = {
  ...config,
  appId: channel.appId,
  webDir: 'dist-taptap',
  android: {
    ...config.android,
    path: channel.stage,
    loggingBehavior: 'none',
    webContentsDebuggingEnabled: false,
  },
};
export default process.env.ACADEMY_TAP_TRIAL === '1' ? trial : config;
