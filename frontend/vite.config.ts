import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { bootStyle } from './bootStyle';

export default defineConfig({
  plugins: [
    react(),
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
