# bearafinitepro — progresso

Repo: https://github.com/bigfatalbear/bearafinitepro · PWA: https://bigfatalbear.github.io/bearafinitepro/

## Estado

- [x] Repo, scaffold Vite/React/TS strict/Tailwind 4/PWA, dependências.
- [x] DSP real: YIN, conversões MIDI/cents, escalas, FFT, chromagram, BPM, score, WAV, phase vocoder.
- [x] Worklets: pitch, meter e pitch-correction (bundled via `scripts/build-worklets.mjs`).
- [x] AudioEngine: microfone, playback, loop A/B, efeitos, IR sintética, mixer, gravação, export WAV, diagnóstico.
- [x] IndexedDB via idb + Zustand (fora do ciclo de renderização para áudio em tempo real).
- [x] UI: dashboard, afinador, playback, treino, gravação, biblioteca, relatórios, config, diagnóstico.
- [x] Ícones PNG 192/512/maskable, manifest, service worker, GitHub Actions.
- [x] typecheck, lint, 10 testes e build passando; deploy validado com 200 em index, manifest, ícones, sw e worklets.

## Pendências / limitações

- Testes manuais de microfone, canto, PWA instalada e offline não executados neste ambiente (sem navegador/interação).
- M4A depende do codec do navegador; pitch correction e pitch shift são aproximações DSP locais.
- Latência é medida e exibida, nunca garantida.

## Comandos

`npm run dev` · `npm run typecheck` · `npm run lint` · `npm run test` · `npm run build` · `npm run preview`
