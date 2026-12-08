import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiBaseUrl = env.VITE_API_BASE_URL?.trim();

  if (mode === 'production') {
    let parsed: URL;
    try {
      if (!apiBaseUrl) throw new Error();
      parsed = new URL(apiBaseUrl);
    } catch {
      throw new Error('VITE_API_BASE_URL must be an absolute HTTPS API URL for production builds.');
    }

    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
      throw new Error('VITE_API_BASE_URL must be an absolute HTTPS API URL without credentials, query, or fragment.');
    }
  }

  return {
    plugins: [react()],
  };
})
