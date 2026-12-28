import { randomBytes } from "node:crypto"
import { appendFileSync, existsSync, readFileSync } from "node:fs"

const file = ".env.local"
if (!process.env.BACKEND_TOKEN && !(existsSync(file) && /^BACKEND_TOKEN=.+/m.test(readFileSync(file, "utf8")))) {
  appendFileSync(file, "\nBACKEND_TOKEN=" + randomBytes(32).toString("hex") + "\n", { mode: 0o600 })
}
