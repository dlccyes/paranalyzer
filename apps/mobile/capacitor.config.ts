import type { CapacitorConfig } from "@capacitor/cli";

// One-time Android setup:
//   cd apps/mobile
//   npm install
//   npm run build          (produces dist/)
//   npx cap add android    (generates android/ - commit it)
//   npx cap sync android

const config: CapacitorConfig = {
  appId: "net.approximator.paranalyzer",
  appName: "Paranalyzer",
  webDir: "dist",
  android: {
    allowMixedContent: true,
  },
};

export default config;
