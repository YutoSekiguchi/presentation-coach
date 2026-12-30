import { uid } from './data.js'
export function slide(text, i = 0, image = '') {
  const [first, ...body] = text.trim().split('\n')
  return {
    id: uid(),
    title: (first || 'Slide ' + (i + 1)).replace(/^#+\s*/, '').slice(0, 100),
    body: first?.length > 100 ? text : body.join('\n').trim(),
    notes: '',
    image,
    weight: 1,
  }
}
export function createDeck(title, texts, minutes = 10) {
  return {
    id: uid(),
    title,
    slides: texts.map((t, i) => slide(t, i)),
    minutes,
    language: 'ja',
    paper: '',
  }
}
export const empty = { decks: [], history: [], qa: [] }
export const validate = (d) =>
  d &&
  ['decks', 'history', 'qa'].every((k) => Array.isArray(d[k])) &&
  d.decks.every(
    (x) =>
      x &&
      typeof x.title === 'string' &&
      typeof x.paper === 'string' &&
      Number(x.minutes) > 0 &&
      Array.isArray(x.slides) &&
      x.slides.length &&
      x.slides.every(
        (t) =>
          typeof t.title === 'string' &&
          typeof t.body === 'string' &&
          typeof t.notes === 'string' &&
          Number(t.weight) > 0 &&
          (!t.image || /^data:image\/(jpeg|png|webp);base64,/.test(t.image)),
      ),
  ) &&
  d.history.every(
    (h) =>
      h &&
      Array.isArray(h.times) &&
      Array.isArray(h.targets) &&
      Array.isArray(h.titles) &&
      typeof h.total === 'number',
  ) &&
  d.qa.every((q) => q && typeof q.question === 'string')
export const demo = {
  ...empty,
  decks: [
    createDeck(
      'ペンの持ちやすさを、どう測るか',
      [
        'ペンの持ちやすさを、どう測るか\nなぞり操作と重心位置の関係',
        '背景と問い\n同じ線をなぞるとき、ペンのどこに重さを感じるかで操作は変わるだろうか。',
        '実験のデザイン\n・重心位置を3条件に設定\n・同じ経路をなぞる課題\n・時間と経路外への逸脱を記録',
        '結果の読み方\n速さと正確さを分けて比較する。\n個人差をどう解釈するか。',
        'まとめ\nペンの持ち方と重心を合わせて検討する。\n次の実験では筆圧にも着目する。',
      ],
      5,
    ),
  ],
}
demo.decks[0].slides.forEach((t, i) => {
  t.weight = [1, 2, 3, 3, 1][i]
  t.notes = [
    '最初に手元のペンを持ってもらう。',
    '経路の話からペン自体の話へ。',
    '比較条件と統制した要因を順に話す。',
    'グラフでは横軸と縦軸を先に示す。',
    '問いへの答えを一言で述べる。',
  ][i]
})
export function timings(deck) {
  let total = 0,
    prev = 0
  const sum = deck.slides.reduce((a, b) => a + b.weight, 0)
  return deck.slides.map((t) => {
    total += t.weight
    const time = Math.round((deck.minutes * 60 * total) / sum),
      out = time - prev
    prev = time
    return out
  })
}
const questions = [
  [
    '目的',
    'どんな人がどんな場面で困っていて、既存手法ではなぜ解決できないのでしょうか？',
    'Who needs this, and why do existing approaches fall short?',
    '具体的な利用場面、従来手法、未解決の部分',
  ],
  [
    '方法',
    '主要な要因以外の影響をどのように切り分けましたか？',
    'How did you isolate the effects of your main variable from possible confounds?',
    '比較条件・統制・残る交絡',
  ],
  [
    '結果',
    '観測した違いが実際の利用場面でも意味を持つ根拠は何ですか？',
    'What evidence suggests the observed difference matters in practice?',
    '効果の大きさ・ばらつき・実用上の基準',
  ],
  [
    '限界',
    'どんな参加者や課題に対しては、この結論が成り立たないと思いますか？',
    'For which populations or tasks might your conclusions not hold?',
    '対象範囲・限界・次の検証',
  ],
  [
    '新規性',
    '最も近い先行研究と比べて、新たに分かったことを一つだけ説明してください。',
    'Compared with the closest prior work, what is the single new insight?',
    '先行研究との比較・貢献・裏付け',
  ],
]
export const questionTypes = questions.map((x) => x[0])
export function questionFor(deck, i, k) {
  const x = questions[k % questions.length],
    en = deck.language === 'en'
  return {
    type: x[0],
    question:
      (en ? 'Regarding “' : '「') + deck.slides[i].title + (en ? '”: ' : '」について、') + x[en ? 2 : 1],
    hints: x[3],
  }
}
export const promptFor = (deck, i, answer = '', q = '') => {
  const s = deck.slides[i],
    en = deck.language === 'en'
  const keywords = s.title.toLowerCase().match(/[a-z]{4,}|[\p{Script=Han}]{2,}|[ァ-ヿ]{3,}/gu) || []
  const paras = deck.paper
    .split(/\n+/)
    .map((t) => ({ t, h: keywords.filter((k) => t.toLowerCase().includes(k)).length }))
    .sort((a, b) => b.h - a.h)
    .slice(0, 12)
    .map((r) => r.t)
    .join('\n')
    .slice(0, 3500)
  return (
    (en
      ? 'Act as a rigorous conference reviewer. Ask exactly one concise question in English grounded in the supplied material. Do not assume missing facts.'
      : '学会の厳しい査読者として、資料を踏まえた具体的な質問を日本語で1問だけ出してください。資料にない事実を仮定しないでください。') +
    (answer
      ? en
        ? ' Challenge the answer with one follow-up.'
        : ' 回答の弱い点を掘り下げてください。'
      : '') +
    '\nPresentation: ' +
    deck.title +
    '\nSlide: ' +
    s.title +
    '\n' +
    s.body.slice(0, 1300) +
    '\nNotes: ' +
    s.notes.slice(0, 650) +
    '\nPaper excerpts: ' +
    paras +
    (answer ? '\nQuestion: ' + q + '\nAnswer: ' + answer.slice(0, 1000) : '')
  )
}
export function bridge(deck, i) {
  const a = deck.slides[i]?.title,
    b = deck.slides[i + 1]?.title
  if (!b)
    return deck.language === 'en'
      ? 'Thank you. I welcome your questions.'
      : '以上です。ご質問をお待ちしています。'
  return deck.language === 'en'
    ? 'With “' + a + '” in mind, let’s turn to “' + b + '”.'
    : 'ここまで「' + a + '」についてお話ししました。次に「' + b + '」を見ていきます。'
}
export function feedback(rec) {
  const notes = [],
    over = rec.total - rec.limit
  const late = rec.times.map((s, i) => [i, s - rec.targets[i]]).sort((a, b) => b[1] - a[1])[0]
  if (over > 0)
    notes.push('持ち時間を' + Math.ceil(over) + '秒超過しました。結論用の時間を先に確保しましょう。')
  if (late && late[1] > 4)
    notes.push(
      late[0] +
        1 +
        '枚目「' +
        rec.titles[late[0]] +
        '」が目標より' +
        Math.ceil(late[1]) +
        '秒長めです。具体例か前提のどちらかを一文短くしてみましょう。',
    )
  if (rec.times.some((t) => t < 1))
    notes.push('未説明のスライドがあります。最後まで通した記録と区別してください。')
  if (rec.transcript) {
    const text = rec.transcript,
      words = rec.language === 'en' ? text.trim().split(/\s+/).length : text.replace(/\s/g, '').length
    notes.push(
      '文字起こしからみた話速は約' +
        Math.round((words * 60) / Math.max(1, rec.total)) +
        (rec.language === 'en' ? '語' : '字') +
        '/分。つなぎ言葉の候補は' +
        (text.match(/えーと|えっと|あのー|そのー|\b(?:um+|uh+)\b/gi) || []).length +
        '回です。',
    )
  }
  if (!notes.length)
    notes.push('時間配分は目標内です。次は各ページの冒頭で結論を一文で伝えてみましょう。')
  return notes
}

export function followUp(deck, index, answer) {
  const en = deck.language === 'en'
  const s = answer
    .trim()
    .split(/[\n。！？!?]/)
    .sort((a, b) => b.length - a.length)[0]
    .slice(0, 80)
  const count = answer
    .normalize('NFKC')
    .match(/\d+\s*(?:人|名|participants?|students?|subjects?|learners?|users?)/i)?.[0]
  if (count)
    return en
      ? 'How were the ' + count + ' recruited, and what guided your choice of sample size?'
      : '「' +
          count +
          '」はどのように募集しましたか？　その人数に決めた根拠と、対象者の偏りについて教えてください。'
  const number = s.match(/\d+(?:\.\d+)?(?:%|人|名|件|ms|秒)?/)?.[0]
  if (number)
    return en
      ? 'You mentioned “' +
          number +
          '”. What is the denominator or comparison baseline, and how uncertain is that value?'
      : '「' + number + '」の算出対象と比較基準を教えてください。ばらつきはどの程度でしたか？'
  return en
    ? 'What alternative explanation could account for “' + s + '”, and how would you test it?'
    : '「' + s + '」には別の説明も考えられます。どんな追加実験があれば、それと区別できますか？'
}
