import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.daywin.app',
  appName: 'DayWin',
  webDir: 'dist',
  backgroundColor: '#F5F5F7',
  server: { androidScheme: 'https' },
  android: { allowMixedContent: false },
  plugins: {
    LocalNotifications: { smallIcon: 'ic_stat_daywin', iconColor: '#6C5CE7' },
    Keyboard: { resize: 'body' },
  },
};

export default config;
