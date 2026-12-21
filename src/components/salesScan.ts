import { createWorker, OEM } from 'tesseract.js'
const workerPath = '/ocr/worker.min.js'
const corePath = '/ocr/tesseract-core-lstm.wasm.js'

export async function scanCard(file: File) {
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath,
    corePath,
    langPath: location.origin + '/ocr',
    cacheMethod: 'none',
  })
  try {
    const {
      data: { text },
    } = await worker.recognize(file)
    const email = text.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0]
    const phone = text.match(/\+?\d[\d ()-]{6,}\d/)?.[0]
    if (!email && !phone) throw Error('No email or phone detected. Try a clearer photo or enter them below.')
    return { email, phone }
  } finally {
    await worker.terminate()
  }
}
