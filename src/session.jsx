import { memo, useCallback, useMemo, useEffectEvent, useState, useRef, useEffect } from 'react'
import {
  Mic,
  AudioLines,
  Timer,
  StickyNote,
  CornerDownRight,
  ZoomIn,
  ZoomOut,
  Captions,
  Settings2,
  Play,
  Pause,
  Square,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Edit3,
  MessageCircle,
} from 'lucide-react'
import { Btn, Dialog, Tag, Section, Heading, Meter, useKeys, useApp, useEditing } from './ui'
import { uid, clock, clamp } from './data'
import { timings, bridge, demo } from './model'
const displayPage = (index) => String(index + 1).padStart(2, '0')
function isTitleSlide(s, mode) {
  const cover = demo.decks[0].slides[0]
  return mode === 'demo' && s.title === cover.title && s.body === cover.body && !s.image
}
function InspectSlide({ s, index, close }) {
  const [zoom, setZoom] = useState(1)
  return (
    <Dialog wide title={displayPage(index) + '　' + s.title} close={close}>
      <div className="row tight inspect-zoom">
        <Btn
          variant="icon"
          icon={ZoomOut}
          aria-label="縮小"
          disabled={zoom <= 1}
          onClick={() => setZoom(zoom - 0.5)}
        />
        <Btn variant="small" onClick={() => setZoom(1)} title="標準に戻す">
          {zoom * 100}%
        </Btn>
        <Btn
          variant="icon"
          icon={ZoomIn}
          aria-label="拡大"
          disabled={zoom >= 4}
          onClick={() => setZoom(zoom + 0.5)}
        />
      </div>
      <div className="inspect-slide" tabIndex={0} role="region" aria-label="スライドの拡大表示">
        {s.image ? (
          <img alt={s.title} src={s.image} style={{ width: zoom * 100 + '%' }} />
        ) : (
          <p className="pre" style={{ fontSize: zoom * 17 + 'px' }}>
            {s.body || s.title}
          </p>
        )}
      </div>
    </Dialog>
  )
}
export const Stage = memo(function Stage({ deck, index }) {
  const { mode } = useApp()
  const s = deck.slides[index]
  const example = isTitleSlide(s, mode)
  const [inspect, setInspect] = useState(false)
  return (
    <div className={'stagecard' + (example ? ' sample-cover' : '')}>
      {s.image ? (
        <img src={s.image} alt={s.title} />
      ) : (
        <div className="contentpage">
          <span className="slidecount">
            SLIDE {displayPage(index)} / {deck.slides.length}
          </span>
          <div key={s.id} className="slide-text" tabIndex={example ? undefined : 0}>
            <h2
              aria-label={example ? s.title : undefined}
              className={s.title.length > 28 ? 'long-title' : ''}
            >
              {example ? s.title.replace('、', '、\n') : s.title}
            </h2>
            {s.body && <p className={s.body.length > 180 ? 'longtxt' : ''}>{s.body}</p>}
          </div>
        </div>
      )}
      {!example && (
        <Btn
          icon={ZoomIn}
          variant="icon inspect-btn"
          title="拡大して読む"
          aria-label="拡大して読む"
          onClick={() => setInspect(true)}
        />
      )}
      {inspect && <InspectSlide s={s} index={index} close={() => setInspect(false)} />}
    </div>
  )
})
const Filmstrip = memo(function Filmstrip({ deck, index, target, move }) {
  const strip = useRef(null)
  const { mode } = useApp()
  useEffect(() => {
    const list = strip.current
    const el = list.children[index]
    if (!el) return
    const item = el.getBoundingClientRect(),
      parent = list.getBoundingClientRect()
    if (item.left < parent.left || item.right > parent.right)
      list.scrollLeft += item.left - parent.left + (item.width - parent.width) / 2
  }, [index])
  return (
    <div role="group" aria-label="スライド一覧" ref={strip} className="filmstrip">
      {deck.slides.map((s, j) => (
        <button
          key={s.id}
          aria-current={index === j ? 'step' : undefined}
          aria-label={j + 1 + '枚目へ移動　' + s.title}
          title={s.title + ' ・ ' + clock(target[j])}
          onClick={() => move(j)}
        >
          {s.image ? (
            <img loading="lazy" alt="" src={s.image} />
          ) : (
            <span className={'mini-page' + (isTitleSlide(s, mode) ? ' sample-cover' : '')}>
              <span>{s.title}</span>
            </span>
          )}
          <span className="thumb-num">
            <b>{displayPage(j)}</b>
            {clock(target[j])}
          </span>
        </button>
      ))}
    </div>
  )
})
function TimeDial({ fraction }) {
  const value = clamp(fraction, 0, 1)
  return (
    <svg viewBox="0 0 100 100" className="time-dial" aria-hidden>
      <circle cx="50" cy="50" r="45" fill="none" stroke="#fff6df2e" strokeWidth="5" />
      <circle
        cx="50"
        cy="50"
        r="45"
        fill="none"
        pathLength="100"
        stroke={fraction > 1 ? '#ffa898' : '#ffb288'}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={String(100 - value * 100) + ' 100'}
        transform="rotate(-90 50 50)"
      />
      {Array.from({ length: 30 }, (_, j) => (
        <path
          key={j}
          d={j % 5 ? 'M50 13v3' : 'M50 12v8'}
          stroke="#ffeee1"
          strokeWidth="1.8"
          strokeOpacity={j % 5 ? 0.46 : 1}
          transform={'rotate(' + j * 12 + ' 50 50)'}
        />
      ))}
      <path
        d="M50 50V25"
        transform={'rotate(' + 360 * value + ' 50 50)'}
        stroke="#ffab78"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="50" cy="50" r="4" fill="#ffab78" />
    </svg>
  )
}
export function Rehearse({
  deck,
  index,
  setIndex,
  complete,
  audioReady,
  loading,
  editSlide,
  script,
  activity,
  settings,
}) {
  const { page, go, notify } = useApp()
  const [live, setLive] = useState(false),
    [started, setStarted] = useState(false),
    [seconds, setSeconds] = useState(() => deck.slides.map(() => 0)),
    [expanded, setExpanded] = useState(false),
    [mic, setMic] = useState(false),
    [transcribe, setTranscribe] = useState(false),
    [busy, setBusy] = useState(false),
    [heard, setHeard] = useState(''),
    [err, setErr] = useState('')
  const rec = useRef(null),
    stt = useRef(null),
    raw = useRef(''),
    due = useRef(null),
    times = useRef(deck.slides.map(() => 0)),
    at = useRef(index),
    alive = useRef(true),
    flow = useRef(false),
    stillHere = useRef(page === 'studio')
  stillHere.current = page === 'studio'
  useEffect(() => {
    activity(busy || started)
  }, [activity, busy, started])
  const s = deck.slides[index],
    target = useMemo(() => timings(deck), [deck]),
    sum = seconds.reduce((a, b) => a + b, 0),
    left = deck.minutes * 60 - sum,
    remaining = target[index] - seconds[index]
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
  const flush = useCallback(() => {
    if (due.current !== null) {
      const now = performance.now()
      times.current[at.current] += (now - due.current) / 1000
      due.current = now
      setSeconds([...times.current])
    }
  }, [])
  const stopMedia = () => {
    flow.current = false
    if (stt.current) {
      try {
        stt.current.abort()
      } catch {}
      stt.current = null
    }
    if (rec.current) {
      if (rec.current.state !== 'inactive') rec.current.stop()
      rec.current.stream.getTracks().forEach((t) => t.stop())
      rec.current = null
    }
  }
  function recognize() {
    if (!transcribe || !Speech) return
    try {
      const sr = new Speech()
      stt.current = sr
      sr.lang = deck.language === 'en' ? 'en-US' : 'ja-JP'
      sr.continuous = true
      sr.interimResults = false
      sr.onresult = (e) => {
        for (let k = e.resultIndex; k < e.results.length; k++)
          if (e.results[k].isFinal) raw.current += e.results[k][0].transcript + ' '
        setHeard(raw.current)
      }
      sr.onerror = (e) => {
        if (e.error !== 'aborted' && e.error !== 'no-speech') {
          flow.current = false
          setErr('音声認識を利用できません。タイマーは継続します。')
        }
      }
      sr.onend = () => {
        if (flow.current && alive.current && stt.current === sr)
          try {
            sr.start()
          } catch {
            flow.current = false
          }
      }
      sr.start()
    } catch {
      setErr('音声認識を開始できませんでした。')
    }
  }
  async function play() {
    if (busy || loading) return
    setErr('')
    setBusy(true)
    try {
      if (mic && !rec.current) {
        let stream
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
          })
          if (!alive.current || !stillHere.current) {
            stream.getTracks().forEach((t) => t.stop())
            return
          }
          const r = new MediaRecorder(stream),
            chunks = []
          r.ondataavailable = (e) => {
            if (e.data.size) chunks.push(e.data)
          }
          r.onstop = () => {
            if (alive.current && chunks.length)
              audioReady(
                new Blob(chunks, {
                  type: r.mimeType,
                }),
              )
          }
          r.start(1000)
          rec.current = r
        } catch {
          stream?.getTracks().forEach((t) => t.stop())
          setMic(false)
          setErr('録音を開始できませんでした。マイクの許可を確認するか、録音なしで開始してください。')
          return
        }
      } else if (rec.current?.state === 'paused') rec.current.resume()
      flow.current = true
      recognize()
      at.current = index
      due.current = performance.now()
      setLive(true)
      setStarted(true)
    } finally {
      setBusy(false)
    }
  }
  function pause() {
    flush()
    due.current = null
    setLive(false)
    flow.current = false
    if (rec.current?.state === 'recording') rec.current.pause()
    if (stt.current) {
      try {
        stt.current.stop()
      } catch {}
      stt.current = null
    }
  }
  const move = useCallback(
    (n) => {
      if (busy) return
      flush()
      const to = clamp(n, 0, deck.slides.length - 1)
      at.current = to
      setIndex(to)
    },
    [busy, deck.slides.length, flush, setIndex],
  )
  function finish() {
    if (!started) return
    pause()
    stopMedia()
    setExpanded(false)
    const entry = {
      id: uid(),
      deck: deck.id,
      title: deck.title,
      language: deck.language,
      at: new Date().toISOString(),
      titles: deck.slides.map((s) => s.title),
      targets: target,
      times: times.current.slice(),
      total: times.current.reduce((a, b) => a + b, 0),
      limit: deck.minutes * 60,
      transcript: raw.current,
    }
    times.current = deck.slides.map(() => 0)
    setSeconds(times.current)
    setStarted(false)
    setLive(false)
    setHeard('')
    raw.current = ''
    setIndex(0)
    complete(entry)
  }
  useEffect(() => {
    if (!live) return
    const id = setInterval(flush, 200)
    return () => clearInterval(id)
  }, [live, flush])
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      stopMedia()
    }
  }, [])
  useEditing(started || busy, '練習中の時間や音声は記録されていません。')
  const pauseOnLeave = useEffectEvent(() => {
    pause()
    notify('計測を一時停止しました。練習画面で再開できます。')
  })
  useEffect(() => {
    if (page !== 'studio') {
      setExpanded(false)
      if (live) pauseOnLeave()
    }
  }, [page, live])
  useKeys((e) => {
    if (page !== 'studio') return
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      move(index + (e.key === 'ArrowLeft' ? -1 : 1))
    }
    if (e.key === ' ' && !e.repeat) {
      e.preventDefault()
      live ? pause() : play()
    }
  })
  useEffect(() => {
    if (!expanded) return
    const dismiss = (e) => {
      if (e.key === 'Escape' && !e.isComposing && !document.querySelector('dialog[open]'))
        setExpanded(false)
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [expanded])
  if (page !== 'studio') return null
  return (
    <div className={'rehearsal' + (expanded ? ' practice-full' : '')}>
      <Heading
        title="発表練習"
        note={
          <span>
            {deck.timeUnconfirmed ? '練習用の初期値 ' : ''}
            {deck.minutes}分　・　{deck.slides.length}枚　・　
            {deck.language === 'ja' ? '日本語' : 'English'}
            {(deck.title !== s.title || s.image) && (
              <span className="deck-caption" title={deck.title}>
                {deck.title}
              </span>
            )}
          </span>
        }
      >
        <Btn
          className="focus-mode"
          variant="ghost"
          icon={expanded ? Minimize2 : Maximize2}
          onClick={(e) => {
            e.currentTarget.blur()
            setExpanded(!expanded)
          }}
        >
          {expanded ? '通常表示' : '集中表示'}
        </Btn>
        {!expanded && !started && !busy && (
          <Btn icon={StickyNote} onClick={script}>
            台本
          </Btn>
        )}
        {!expanded && !started && !busy && (
          <Btn icon={Settings2} onClick={settings}>
            発表の設定
          </Btn>
        )}
        {!expanded && !started && !busy && (
          <Btn icon={FolderOpen} onClick={() => go('library')}>
            資料を変更
          </Btn>
        )}
      </Heading>
      <div className="coach">
        <div className="stack deck-rail">
          <div className="compact-clock dark-clock">
            <div className="between">
              <b className={left < 0 ? 'red' : ''}>
                {left < 0 ? '超過' : '残り'}　{clock(Math.ceil(Math.abs(left)))}
              </b>
              <span className={remaining < 0 ? 'red' : ''}>
                {live ? '計測中' : 'ページ'}　{clock(seconds[index])} / {clock(target[index])}
              </span>
            </div>
            <Meter label="経過時間の目安" value={sum} max={deck.minutes * 60} />
          </div>
          <Stage deck={deck} index={index} />
          <div className="coach-ctrl">
            <div className="row tight">
              <Btn
                icon={ChevronLeft}
                aria-label="前のスライド"
                disabled={index === 0}
                onClick={() => move(index - 1)}
              />
              <select
                aria-label="スライド番号"
                value={index}
                onChange={(e) => move(Number(e.target.value))}
              >
                {deck.slides.map((s, j) => (
                  <option key={s.id} value={j}>
                    {j + 1} / {deck.slides.length}
                  </option>
                ))}
              </select>
              <Btn
                aria-label="次のスライド"
                icon={ChevronRight}
                onClick={() => move(index + 1)}
                disabled={index === deck.slides.length - 1}
              />
            </div>
            <div className="row tight">
              <Btn
                variant="primary"
                disabled={busy || loading}
                icon={live ? Pause : Play}
                onClick={(e) => {
                  e.currentTarget.blur()
                  live ? pause() : play()
                }}
              >
                {busy ? '準備中' : live ? '一時停止' : started ? '再開' : '練習を開始'}
              </Btn>
              {started && (
                <Btn icon={Square} variant="warning" onClick={finish}>
                  終了・記録
                </Btn>
              )}
            </div>
          </div>
          {!expanded && deck.slides.length > 1 && (
            <Filmstrip deck={deck} index={index} move={move} target={target} />
          )}
          {err && (
            <div role="alert" className="notice red">
              {err}
            </div>
          )}
          <Section
            className="speaker-notes"
            title={
              <span className="row tight">
                <StickyNote size={17} />
                話すこと
              </span>
            }
            actions={
              <Btn
                variant="ghost small"
                disabled={live || busy}
                icon={Edit3}
                onClick={() => editSlide(index)}
              >
                編集
              </Btn>
            }
          >
            <p className="pre">{s.notes || '発表者メモを追加できます。'}</p>
          </Section>
          <small className="desktop">
            <kbd>←</kbd> <kbd>→</kbd> スライド移動　　<kbd>Space</kbd> 計測・一時停止　　<kbd>Esc</kbd>{' '}
            集中表示を解除
          </small>
        </div>
        <div className="stack coach-aside">
          <Section
            className="stack compact timer-wide dark-clock"
            title={
              <span className="row tight">
                <Timer size={18} />
                {left < 0 ? '持ち時間を超過' : '残り時間'}
              </span>
            }
            actions={
              <span className={live ? 'live state' : 'state'}>
                {live ? '計測中' : started ? '停止中' : '準備完了'}
              </span>
            }
          >
            <div className="between clock-face">
              <div className={'timevalue ' + (left <= 0 ? 'red' : left < 30 ? 'amber' : '')}>
                {left < 0 ? '+' : ''}
                {clock(Math.ceil(Math.abs(left)))}
              </div>
              <TimeDial fraction={sum / (deck.minutes * 60)} />
            </div>
            <Meter value={sum} max={deck.minutes * 60} label="経過時間" />
            <div className="between">
              <small>経過 {clock(sum)}</small>
              <small>全体 {clock(deck.minutes * 60)}</small>
            </div>
            <hr />
            <div className="between">
              <span>このスライド</span>
              <b className={remaining < 0 ? 'red' : ''}>
                {clock(seconds[index])} / {clock(target[index])}
              </b>
            </div>
            {remaining < 0 && <small className="amber">目安を{Math.ceil(-remaining)}秒超過</small>}
          </Section>
          {!started ? (
            <Section
              title={
                <span className="row tight">
                  <AudioLines size={18} />
                  音声オプション
                </span>
              }
              className="stack compact audio-choices"
            >
              <label className="check">
                <input
                  type="checkbox"
                  disabled={!navigator.mediaDevices || !window.MediaRecorder}
                  checked={mic}
                  onChange={(e) => setMic(e.target.checked)}
                />
                <Mic size={16} /> 音声を録音
              </label>
              <small>録音は練習後に手動で保存できます。</small>
              <label className="check">
                <input
                  type="checkbox"
                  disabled={!Speech}
                  checked={transcribe}
                  onChange={(e) => setTranscribe(e.target.checked)}
                />
                <Captions size={16} /> ブラウザで文字起こし
              </label>
              <small>
                {Speech
                  ? 'オンにすると音声がブラウザ提供元のサーバーに送られる場合があります。機密発表ではオフにしてください。'
                  : 'このブラウザでは音声認識を利用できません。'}
              </small>
            </Section>
          ) : (
            <div className="row">
              {mic && (
                <Tag tone="red">
                  <Mic size={14} /> {live ? '録音中' : '録音一時停止'}
                </Tag>
              )}
              {transcribe && <p className="muted">{heard.slice(-240) || '音声を待っています'}</p>}
            </div>
          )}
          <Section
            className="next-bridge"
            title={
              <span className="row tight">
                <CornerDownRight size={17} />
                次へのつなぎ
              </span>
            }
          >
            <p>{bridge(deck, index)}</p>
          </Section>
          {!started && !expanded && (
            <Btn icon={MessageCircle} onClick={() => go('questions')}>
              このスライドで質疑練習
            </Btn>
          )}
        </div>
      </div>
    </div>
  )
}
