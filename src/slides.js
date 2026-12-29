import { readPages, pdfSource, pageString, presentation } from './reader'
import { createDeck, slide } from './model'
export async function importDeck(file, progress) {
  const title = file.name.replace(/\.[^.]+$/, '')
  if (/\.pptx$/i.test(file.name)) {
    const rows = await presentation(file)
    if (rows.length > 150 || rows.some((x) => x.text.length > 30000 || x.notes.length > 30000))
      throw Error('150枚以内、各3万文字以内にしてください。')
    if (!rows.some((r) => r.text || r.notes))
      throw Error('文字やノートが見つかりません。図だけの資料はPDFにして開いてください。')
    const deck = createDeck(
      title,
      rows.map((r) => r.text),
    )
    deck.slides.forEach((s, i) => {
      s.notes = rows[i].notes
    })
    return deck
  }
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
    await doc.loadingTask.destroy()
  }
}
