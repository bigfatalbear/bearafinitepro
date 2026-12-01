# Bearafinite Pro

Estúdio vocal profissional offline para treinamento de afinação, análise de pitch, reprodução de playback, transposição, efeitos, gravação e acompanhamento da evolução vocal.

**PWA instalável · 100% local · sem backend · GitHub Pages**

## Funcionalidades

- Afinador com pitch em tempo real (YIN em AudioWorklet), frequência, cents, confiança, RMS, pico e clipping.
- Piano roll com rastro de voz, notas alvo, grid e janelas de tempo.
- Importação local de MP3/WAV/OGG/M4A (quando o navegador suporta o codec), waveform, A/B loop, transporte.
- Análise de BPM por envelope de onsets e tonalidade por chromagram + Krumhansl-Schmuckler.
- Transposição real e time stretch por phase vocoder (nunca `playbackRate`).
- Cadeia vocal: HPF, EQ de 4 bandas, compressor, de-esser, reverb com IR gerada matematicamente, delay, master e limiter.
- Mixer com volume, pan, mute e medidores; monitoramento de microfone sob intervenção explícita do usuário.
- Gravação com MediaRecorder, biblioteca local e exportação WAV PCM 16-bit.
- Treinos: Pitch Match, escalas, melodias, free practice, playback e recording session, com Ghost Synth local.
- Score ponderado (afinação 60%, estabilidade 20%, cobertura 20%), relatórios JSON/CSV e evolução salva.
- IndexedDB com projects, tracks, recordings, presets, profiles, sessions e analysis.
- Diagnóstico do sistema, atalhos de teclado, PWA offline com atualização controlada.

## Executar

```powershell
npm install
npm run dev
```

## Validar

```powershell
npm run typecheck
npm run lint
npm run test
npm run build
npm run preview
```

## Arquitetura

```
UI (React) → estado (Zustand) → AudioEngine → AudioWorklet/DSP → saída de áudio
```

- O React nunca processa áudio em tempo real. Dados de alta frequência ficam em refs fora do ciclo de renderização; a UI é atualizada no máximo a cada 100 ms.
- `AudioEngine` possui o único `AudioContext` da sessão e todos os `AudioNode`. Nenhum nó é colocado no estado global.
- Worklets: `pitch-processor` (YIN + RMS + clipping), `meter-processor` (peak/RMS/LUFS aproximado) e `pitch-correction-processor` (retune em tempo real com crossfade granular).
- DSP puro em `src/audio/dsp`: conversões MIDI/cents, FFT, chromagram, BPM, score, WAV e phase vocoder.
- Persistência em IndexedDB via `idb`; blobs de áudio são armazenados como `Blob`, não em memória React.

### Decisões técnicas

- **Hash routing:** GitHub Pages não fornece fallback de rotas; `#/rota` funciona após refresh sem configuração do servidor.
- **Tailwind 4** via `@tailwindcss/vite` (sem `tailwind.config.ts`).
- **Pitch shift:** phase vocoder off-line com sobreposição e janelas de Hann; `playbackRate` não é usado como transpositor.
- **Reverb:** resposta ao impulso sintética, gerada uma vez por preset/decay e reutilizada.
- **A4 configurável** de 432 a 446 Hz, respeitada em todas as conversões.

## PWA e GitHub Pages

`vite.config.ts` usa `base: "/bearafinitepro/"`, manifest com `start_url` e `scope` no subpath, `registerType: "prompt"` e Workbox com `navigateFallback`. O workflow `.github/workflows/deploy.yml` executa typecheck, lint, testes e build antes de publicar.

URL: `https://bigfatalbear.github.io/bearafinitepro/`

## Limitações reais

- Latência, sample rate e tamanho de buffer são **medidos** e exibidos; nunca são prometidos como valores fixos.
- M4A depende do codec disponível no navegador; arquivos não suportados são recusados com mensagem clara.
- AudioWorklet não existe em navegadores antigos; a aplicação sinaliza o resource indisponível em vez de esconder a falha.
- Seleção de dispositivo de saída depende de suporte do navegador (principalmente Chrome/Edge).
- Pitch correction e pitch shift são aproximações DSP locais; a qualidade varia com o material de áudio.
- Toda a análise é heurística: BPM, tonalidade e score exibem confiança e permitem correção manual.

## Privacidade

Microfone somente após autorização explícita. Áudio e arquivos são processados neste dispositivo e nunca enviados automaticamente. Dados podem ser apagados em Configurações → Apagar todos os dados. Sem analytics externo.

## Atalhos

`Space` play/pause · `R` gravação · `L` loop · `M` monitor · `T` afinador · `G` ghost synth · `Esc` fechar modal.

## Licenças

React, Vite, Tailwind, Framer Motion, Lucide, Zustand, idb e vite-plugin-pwa são distribuídos sob licenças compatíveis com uso público. Consulte os arquivos de licença das dependências em `node_modules`.
