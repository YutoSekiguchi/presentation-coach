import { useState, useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, Download, Undo2 } from 'lucide-react'
import { Dialog, Btn, useEditing } from './ui'
import { Stage } from './session'
import { scriptSummary, scriptMarkdown } from './scriptModel.js'
import { clock, download } from './data.js'
import './script.css'

export function ScriptEditor({ deck, index, save, close, history }) {
  const [n, select] = useState(index)
  const [base] = useState(() => deck.slides.map((x) => x.notes || ''))
  const [notes, write] = useState(base)
  const [search, filter] = useState('')
  const strip = useRef(null)
  useEffect(() => {
    const row = strip.current
    const cell = row?.children[n]
    if (!cell) return
    const box = cell.getBoundingClientRect(),
      area = row.getBoundingClientRect()
    if (box.left < area.left || box.right > area.right)
      row.scrollLeft += box.left - area.left - (row.clientWidth - box.width) / 2
    if (box.top < area.top || box.bottom > area.bottom) row.scrollTop += box.top - area.top
  }, [n])
  const summary = scriptSummary(deck, notes)
  const { slides, unit, total, count, pace } = summary
  const active = slides[n]
  const changed = notes.filter((t, i) => t !== base[i]).length
  const recent = history.find(
    (x) =>
      x.deck === deck.id &&
      x.titles.length === deck.slides.length &&
      x.titles.every((v, i) => v === deck.slides[i].title),
  )
  const find = search.trim().normalize('NFKC').toLowerCase()
  const hits = find
    ? slides.filter((r) => (r.title + ' ' + notes[r.i]).normalize('NFKC').toLowerCase().includes(find))
    : []
  const nextMatch = () => {
    if (hits.length) select((hits.find((r) => r.i > n) || hits[0]).i)
  }
  const edit = (value) => write(notes.map((text, i) => (n === i ? value : text)))
  useEditing(changed > 0, '台本の変更が残っています。')
  return (
    <Dialog
      wide
      title="発表台本"
      close={close}
      dirty={!!changed}
      save={changed ? '反映して練習へ' : '練習へ'}
      submit={() => {
        if (
          deck.slides.length !== notes.length ||
          deck.slides.some((s, i) => (s.notes || '') !== base[i])
        )
          throw Error('資料が変更されました。台本を保存してから資料を開き直してください。')
        if (changed) save({ ...deck, slides: deck.slides.map((x, i) => ({ ...x, notes: notes[i] })) })
        close(true)
      }}
    >
      <div className="script-sheet">
        <div className="script-bar">
          <div>
            <h3 data-focus tabIndex={-1}>
              {deck.title}
            </h3>
            <small>
              {deck.minutes}分　{count}/{slides.length}枚に原稿あり　計{total.toLocaleString()}
              {unit}　{pace.toLocaleString()}
              {unit}/分
            </small>
          </div>
          <div className="script-search">
            <input
              type="search"
              value={search}
              onChange={(e) => filter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  if (!e.nativeEvent.isComposing) nextMatch()
                }
              }}
              placeholder="台本を検索"
              aria-label="台本を検索"
            />
            <Btn variant="small" disabled={!hits.length} onClick={nextMatch}>
              {search ? hits.length + '件' : '次へ'}
              <ArrowRight size={14} />
            </Btn>
            <Btn
              variant="icon ghost"
              icon={Download}
              title="台本をMarkdownで保存"
              aria-label="台本をMarkdownで保存"
              onClick={() =>
                download(
                  deck.title.replace(/[\\/:*?"<>|]/g, '-') + '-台本.md',
                  scriptMarkdown(deck, notes),
                  'text/markdown;charset=utf-8',
                )
              }
            />
          </div>
        </div>
        <div className="script-layout">
          <div>
            <Stage index={n} deck={deck} />
            <div className="script-pager">
              <Btn
                variant="icon ghost"
                aria-label="前のスライド"
                disabled={!n}
                icon={ArrowLeft}
                onClick={() => select(n - 1)}
              />
              <select
                aria-label="台本のスライド"
                value={n}
                onChange={(e) => select(Number(e.target.value))}
              >
                {slides.map((x) => (
                  <option key={x.i} value={x.i}>
                    {x.i + 1}. {x.title}
                  </option>
                ))}
              </select>
              <Btn
                variant="icon ghost"
                aria-label="次のスライド"
                disabled={n + 1 === slides.length}
                icon={ArrowRight}
                onClick={() => select(n + 1)}
              />
            </div>
            <div className="script-strip" ref={strip} role="group" aria-label="ページと時間配分">
              {slides.map((x) => (
                <button
                  type="button"
                  key={x.i}
                  title={x.title + '　' + clock(x.seconds)}
                  aria-label={x.i + 1 + '枚目　' + x.title}
                  aria-pressed={x.i === n}
                  data-written={!!x.n}
                  onClick={() => select(x.i)}
                >
                  {x.i + 1}
                </button>
              ))}
            </div>
          </div>
          <div className="script-page">
            <div className="between">
              <b>
                {n + 1} / {slides.length}枚
              </b>
              <small>
                {clock(active.start)}〜{clock(active.end)}　目標 {active.seconds}秒
              </small>
            </div>
            <textarea
              key={n}
              aria-label="このスライドで話すこと"
              rows="6"
              maxLength={30000}
              value={notes[n]}
              onChange={(e) => edit(e.target.value)}
              placeholder="このスライドで話すこと"
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || !(e.ctrlKey || e.metaKey) || e.key !== 'Enter') return
                e.preventDefault()
                if (n + 1 < slides.length) select(n + 1)
              }}
            />
            <div className="between">
              <small>
                {active.n}
                {unit}
                {active.n > 0 && active.seconds > 0
                  ? '　配分内に読むには ' + active.pace + unit + '/分'
                  : ''}
                {recent?.times[n] > 0 ? '　前回 ' + Math.round(recent.times[n]) + '秒' : ''}
              </small>
              <Btn
                variant="small ghost"
                icon={Undo2}
                disabled={notes[n] === base[n]}
                onClick={() => edit(base[n])}
              >
                このページを戻す
              </Btn>
            </div>
            <small>
              {changed ? changed + '枚を編集中　' : ''}
              元ファイルは変わりません。練習用の台本に反映されます。
            </small>
          </div>
        </div>
      </div>
    </Dialog>
  )
}
