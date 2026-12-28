export function hosted() {
  return process.env.VERCEL === "1" || process.env.VOICEAI_HOSTED === "1"
}
