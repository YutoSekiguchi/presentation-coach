import { readPages, pdfSource, pageString } from './reader'
import { createDeck, slide } from './model'
export async function importDeck(file, progress) {
  const title = file.name.replace(/\.[^.]+$/, '')
  if (!/\.pdf$/i.test(file.name)) {
    const pages = await readPages(file)
    if (pages.length > 150 || pages.some((p) => p.length > 30000))
      throw Error('150ページ以内、各3万文字以内にしてください。')
    return createDeck(title, pages)
  }
  const doc = await pdfSource(file)
  try {
    if (doc.numPages > 120) throw Error('PDFは120ページ以内に分割してください。')
    const deck = createDeck(title, []),
      canvas = document.createElement('canvas')
    let bytes = 0
    for (let i = 1; i <= doc.numPages; i++) {
      progress(i + ' / ' + doc.numPages)
      const page = await doc.getPage(i)
      const orig = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: 1350 / Math.max(orig.width, orig.height) })
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise
      const image = canvas.toDataURL('image/jpeg', 0.84)
      bytes += image.length
      if (bytes > 100 * 1024 * 1024) throw Error('画像容量が大きいため、PDFを分割してください。')
      deck.slides.push(slide(await pageString(page), i - 1, image))
      page.cleanup()
    }
    return deck
  } finally {
    await doc.destroy()
  }
}
