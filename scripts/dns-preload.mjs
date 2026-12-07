import nextEnv from "@next/env";
import { configureDns } from "../lib/dns.mjs";

nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
configureDns();
