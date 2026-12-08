export default {
  workspaces: {
    ".": {
      entry: [],
      project: [],
      expo: false,
      // express-rate-limit hoists to root and resolves its Express types from here (see memory notes).
      ignoreDependencies: ["@types/express"],
    },

    backend: {
      prisma: false,
      project: ["src/**/*.ts", "prisma/seed/**/*.ts"],
      // Type augmentation target only; the types arrive through @types/express.
      ignoreDependencies: ["express-serve-static-core"],
    },

    io: {
      prisma: false,
      project: ["src/**/*.ts"],
    },

    mobile: {
      project: ["src/**/*.{ts,tsx}"],
      // knip's expo plugin infers expo-updates from app.json, but the app does not ship OTA updates.
      ignoreDependencies: ["expo-updates"],
      paths: {
        "@/*": ["./src/*"],
      },
    },

    "packages/db": {
      prisma: false,
      project: ["src/**/*.ts"],
    },

    "packages/auth-jwt": {
      project: ["src/**/*.ts"],
    },

    "packages/server-kit": {
      project: ["src/**/*.ts"],
    },

    "tools/content": {
      entry: ["src/execute/programRunnerWorker.ts"],
      project: ["src/**/*.ts"],
    },

    "packages/*": {
      project: ["src/**/*.ts"],
    },
  },
};
