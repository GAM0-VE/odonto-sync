import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Permite acceder al servidor Vite desde fuera del contenedor Docker
    host: true,
    port: 5173,
    watch: {
      // Necesario para que Hot Module Replacement (HMR) detecte cambios en Windows + WSL 2
      usePolling: true,
    },
  },
})
