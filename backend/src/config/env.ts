import dotenv from "dotenv";
import fs from "fs";
import path from "path";

const envPaths = [
  path.resolve(__dirname, "../../../.env"),
  path.resolve(__dirname, "../../.env"),
];

const loaded = envPaths.find((envPath) => fs.existsSync(envPath));
if (loaded) {
  dotenv.config({ path: loaded });
} else {
  dotenv.config();
}

const requireEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Eksik ortam degiskeni: ${key}`);
  }
  return value;
};

export const env = {
  port: Number(process.env.PORT ?? 4000),
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  authMode: process.env.AUTH_MODE ?? "ldap",
  db: {
    host: requireEnv("DB_HOST"),
    port: Number(requireEnv("DB_PORT")),
    user: requireEnv("DB_USER"),
    password: requireEnv("DB_PASSWORD"),
    name: requireEnv("DB_NAME"),
  },
  jwtSecret: requireEnv("JWT_SECRET"),
  ldap: {
    url: process.env.LDAP_URL ?? "",
    bindDn: process.env.LDAP_BIND_DN ?? "",
    bindPassword: process.env.LDAP_BIND_PASSWORD ?? "",
    baseDn: process.env.LDAP_BASE_DN ?? "",
    userFilter: process.env.LDAP_USER_FILTER ?? process.env.LDAP_SEARCH_FILTER ?? "",
  },
};
