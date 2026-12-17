import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { bootStyle } from './bootStyle';
import { BUILDINGS, MODELS } from './src/lobby/district/districtModel';
import { VEHICLE_MODELS } from './src/lobby/district/districtTraffic';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'district-runtime-models',
      apply: 'build',
      generateBundle() {
        // Include catalog previews as well as models used by the renderer.
        const models = [...BUILDINGS, ...MODELS, ...VEHICLE_MODELS]
          .filter(model => model.pack.startsWith('kenney/'))
          .map(model => model.pack + '/' + model.file);
        this.emitFile({
          type: 'asset',
          fileName: 'district/kenney/runtime.json',
          source: JSON.stringify([...new Set(models)].sort()),
        });
      },
    },
    {
      name: 'inline-mode-boot-style',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          return html.replace('<!-- mode-boot-style -->', () => bootStyle);
        },
      },
    },
  ],
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    rollupOptions: { input: { manor: 'index.html', lobby: 'lobby.html', exit: 'exit.html', empire: 'empire.html', blackjack: 'blackjack.html', reels: 'reels.html', indianRuby: 'indian-ruby.html', frankenstein: 'frankenstein.html', nineLives: 'nine-lives.html', neonVault: 'neon-vault.html', midnightMerge: 'midnight-merge.html', midnightDice: 'midnight-dice.html', lounge: 'lounge.html', roulette: 'roulette.html', poker: 'poker.html' } },
  },
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
});
