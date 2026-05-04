import type { CapacitorConfig } from "@capacitor/cli";

const appUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://foodstagram.example.com";

const config: CapacitorConfig = {
  appId: "com.foodstagram.app",
  appName: "Foodstagram",
  webDir: "public",
  server: {
    url: appUrl,
    cleartext: true,
  },
};

export default config;
