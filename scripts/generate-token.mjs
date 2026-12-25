import { randomBytes } from "node:crypto";

const token = randomBytes(32).toString("base64url");
console.log("\nGenerated local token (store it safely):\n");
console.log(token);
console.log("\nSet it in .dev.vars as JARVIS_API_TOKEN=<token>\n");
