import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",      // expose to all interfaces
    allowedHosts: true    // ✅ allow Cloudflare/ngrok/etc.
  },
})
