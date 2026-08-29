import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      // ../shared 를 상대 경로로 import 하므로 루트 밖 읽기를 허용한다.
      allow: ['..'],
    },
  },
})
