import { unzipSync, strFromU8 } from 'fflate'
export async function pdfSource(f, password) {
  if (f.size > 60 * 1024 * 1024) throw Error('60 MB以内のPDFを選んでください。')
  const pdf = await import('pdfjs-dist/build/pdf.mjs')
  pdf.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  try {
    return await pdf.getDocument({
      data: new Uint8Array(await f.arrayBuffer()),
      isEvalSupported: false,
      useSystemFonts: true,
      stopAtErrors: false,
      password,
    }).promise
  } catch {
    throw Error('PDFを開けません。パスワードのないPDFを指定してください。')
  }
}
export async function pageString(page) {
  const content = await page.getTextContent()
  let last = null,
    txt = ''
  for (const item of content.items) {
    if (!('str' in item)) continue
    const [a, b, c, d, x, y] = item.transform
    if (last && !txt.endsWith('\n')) {
      if (Math.abs(last.y - y) > Math.max(3, item.height * 0.55)) txt += '\n'
      else if (x - last.x > Math.max(1, item.height * 0.13)) txt += ' '
    }
    txt += item.str + (item.hasEOL ? '\n' : '')
    last = { y, x: x + item.width }
  }
  return txt.trim()
}
export async function readPages(f, progress = () => {}) {
  if (f.size > 60 * 1024 * 1024) throw Error('60 MB以内のファイルを選択してください。')
  const ext = f.name.split('.').pop().toLowerCase()
  let pages = []
  if (ext === 'pdf') {
    const doc = await pdfSource(f)
    try {
      if (doc.numPages > 400) throw Error('400ページ以内に分けて読み込んでください。')
      for (let n = 1; n <= doc.numPages; n++) {
        progress(n, doc.numPages)
        let page = await doc.getPage(n)
        pages.push(await pageString(page))
        page.cleanup()
      }
    } finally {
      await doc.destroy()
    }
  } else if (ext === 'pptx' || ext === 'docx') {
    let total = 0
    const data = unzipSync(new Uint8Array(await f.arrayBuffer()), {
      filter: (entry) => {
        if (!/^(ppt\/slides\/slide\d+|word\/document)\.xml$/.test(entry.name)) return false
        total += entry.originalSize
        if (!Number.isFinite(total) || total > 24000000) throw Error('展開後のテキストが大きすぎます。')
        return true
      },
    })
    const order = Object.keys(data).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    pages = order.map((k) => {
      const xml = new DOMParser().parseFromString(strFromU8(data[k]), 'application/xml')
      return Array.from(xml.getElementsByTagNameNS('*', 'p'), (p) =>
        Array.from(p.getElementsByTagNameNS('*', 't'), (n) => n.textContent).join(''),
      ).join('\n')
    })
  } else {
    if (f.size > 8 * 1024 * 1024) throw Error('テキストは8 MB以内で指定してください。')
    const txt = await f.text()
    pages = txt.split(/\r?\n---+\s*\r?\n|\f/g)
  }
  if (!pages.some((p) => p.trim()))
    throw Error('文字を読み取れません。画像のみの文書はテキスト化してからお試しください。')
  return pages
}
export const docs = '.txt,.md,.tex,.docx,.pptx,.pdf,.csv'
export const readDocument = async (file, progress) => (await readPages(file, progress)).join('\n\n')
