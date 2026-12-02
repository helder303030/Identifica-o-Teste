/*
 * SIP — Transcrição de áudio no próprio telemóvel (Whisper, via Transformers.js)
 * O áudio nunca sai do aparelho. Na primeira utilização o modelo é descarregado de
 * huggingface.co e fica guardado no telemóvel (Cache Storage) para funcionar sem internet.
 */
import { pipeline, env } from './transformers/transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.wasmPaths = new URL('./transformers/', import.meta.url).href;
env.backends.onnx.wasm.numThreads = 1;

const MODELO = 'onnx-community/whisper-base';
let transcritor = null;

async function obterTranscritor(id) {
  if (transcritor) return transcritor;
  transcritor = await pipeline('automatic-speech-recognition', MODELO, {
    device: 'wasm',
    dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' },
    progress_callback: (p) => self.postMessage({ tipo: 'progresso', id, p })
  });
  return transcritor;
}

self.onmessage = async (ev) => {
  const { id, audio, idioma } = ev.data || {};
  try {
    const t = await obterTranscritor(id);
    self.postMessage({ tipo: 'a-transcrever', id });
    const r = await t(audio, {
      language: idioma || 'portuguese',
      task: 'transcribe',
      chunk_length_s: 30,
      stride_length_s: 5
    });
    const texto = (Array.isArray(r) ? r.map(x => x.text).join(' ') : (r && r.text) || '').replace(/\s+/g, ' ').trim();
    self.postMessage({ tipo: 'resultado', id, texto });
  } catch (e) {
    transcritor = null;
    self.postMessage({ tipo: 'erro', id, erro: String((e && e.message) || e) });
  }
};
