import { createWorker, OEM } from 'tesseract.js'
const workerPath = '/ocr/worker.min.js'
const corePath = '/ocr/tesseract-core-lstm.wasm.js'

export interface ScanCardResult {
  email?: string
  phone?: string
  company?: string
  contact?: string
  confidence: number
  warnings: string[]
  rawLines: string[]
}

const COMPANY_HINT_RE = /\b(ltd|llc|inc|corp|corporation|group|co\.|company|solutions|technologies|tech|limited|plc|enterprises|agency|partners|global|international|services|studio|labs|ventures)\b/i
const SKIP_LINE_RE = /(@|https?:|www\.|tel:|fax:|mob:|cell:|email:|address:|po box)/i

export async function scanCard(file: File): Promise<ScanCardResult> {
  if (!file || !file.type.startsWith('image/')) {
    throw Error('Select a valid JPG, PNG, or WebP business card photo.')
  }
  if (file.size === 0) {
    throw Error('The selected image is empty. Try another photo.')
  }
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath,
    corePath,
    langPath: location.origin + '/ocr',
    cacheMethod: 'none',
  })
  try {
    const {
      data: { text, confidence },
    } = await worker.recognize(file)
    const rawLines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length >= 2)
      .slice(0, 12)

    const email = text.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0]
    const phone = text.match(/\+?\d[\d ()-]{6,}\d/)?.[0]?.trim()

    const textLines = rawLines.filter((line) => !SKIP_LINE_RE.test(line) && !/^\+?\d[\d ()-]{6,}$/.test(line))
    const company = textLines.find((line) => COMPANY_HINT_RE.test(line))?.slice(0, 100)
    const contact = textLines
      .find(
        (line) =>
          line !== company &&
          /^[A-Z][a-zA-Z'’-]+(?:\s+[A-Z][a-zA-Z'’-]+){1,2}$/.test(line),
      )
      ?.slice(0, 100)

    const warnings: string[] = []
    if (confidence < 60) {
      warnings.push('Low scan clarity — double-check every extracted field.')
    }
    if (!email) {
      warnings.push('No email detected on the card.')
    }
    if (!phone) {
      warnings.push('No phone number detected on the card.')
    }

    if (!email && !phone && !company && !contact) {
      throw Error('No contact details detected. Try a brighter, closer photo or enter them manually.')
    }

    return {
      email,
      phone,
      company,
      contact,
      confidence: Math.round(confidence),
      warnings,
      rawLines: rawLines.slice(0, 5),
    }
  } finally {
    await worker.terminate()
  }
}

