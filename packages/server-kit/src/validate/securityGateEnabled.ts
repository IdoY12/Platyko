import config from "config";

/**
 * The boot gates run with the production config overlay, and also whenever NODE_ENV says
 * production: a production process started without NODE_CONFIG_ENV must fail closed instead of
 * booting on the development defaults ("change-me" secrets, CORS "*").
 */
export function securityGateEnabled(): boolean {
  return config.get<boolean>("app.validateSecurity") || process.env.NODE_ENV === "production";
}
