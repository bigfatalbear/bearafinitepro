# bearafinitepro — progresso

Repo: https://github.com/bigfatalbear/bearafinitepro
Branch padrão: main. Objetivo: PWA offline de estúdio vocal (React + TS + Vite + Tailwind + PWA).

## Estado atual

- [x] Repo criado, clonado em `Projects/bearafinitepro`.
- [x] Scaffold: package.json, tsconfig strict, vite.config.ts (base `/bearafinitepro/`, vite-plugin-pwa), eslint.config.js, index.html, main.tsx.
- [x] Dependências instaladas (React 19, Vite 8, Tailwind 4, PWA plugin, Zustand, idb, Vitest 5).
- [x] Tipos em `src/types/index.ts` e `src/types/db.ts`.
- [x] DSP: `pitch.ts` (YIN, conversões, escalas), `fft.ts`, `bpm.ts`, `key.ts`, `score.ts`, `wav.ts`, `transform.ts` (phase vocoder).
- [x] Worklets: `pitch-processor.ts`, `meter-processor.ts`.
- [x] `AudioEngine.ts` (grafo, mic, playback, loop, efeitos, reverb IR, gravação, export WAV, diagnóstico).
- [x] IndexedDB via idb (`src/db/database.ts`) e stores Zustand (`src/store/useStudio.ts`, `src/audio/engine.ts`).
- [ ] UI: App/routes/layout/páginas/componentes/canvas.
- [ ] Ícones PNG + manifest validado.
- [ ] Workflow GitHub Actions + deploy.
- [ ] typecheck/lint/test/build e validação online.

## Próximos passos

1. Rodar `npm run typecheck` e corrigir erros do código já escrito.
2. Criar canvas (PitchCanvas, WaveformCanvas, SpectrumCanvas) e componentes UI.
3. Montar rotas hash (dashboard, tuner, playback, training, recording, library, reports, settings, diagnostics).
4. Gerar ícones PNG, workflow de deploy, README.
5. Validar build e publicar.

## Decisões técnicas

- Hash routing em vez de History API: GitHub Pages não tem fallback de rotas.
- Tailwind 4 via `@tailwindcss/vite` (sem tailwind.config.ts).
- Pitch shift/time stretch por phase vocoder offline (`transformPitch`), nunca `playbackRate`.
- Dados de áudio ficam apenas no dispositivo; sem backend.
