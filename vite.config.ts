import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relatif agar jalan di GitHub Pages (subfolder) maupun Capacitor
export default defineConfig({ base: './', plugins: [react()] });
