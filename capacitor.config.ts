import type { CapacitorConfig } from '@capacitor/cli';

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

export default config;
