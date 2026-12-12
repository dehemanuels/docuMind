import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base must match the GitHub repository name (case sensitive) when hosted on GitHub Pages
export default defineConfig({ base: '/docuMind/', plugins: [react()] });
