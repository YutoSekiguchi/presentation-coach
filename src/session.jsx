import { useEffectEvent, useState, useRef, useEffect } from 'react'
import {
  Mic,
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
import { Btn, Tag, Section, Heading, Meter, useKeys, useApp, useEditing } from './ui'
import { uid, clock, clamp } from './data'
import { timings, bridge } from './model'
export function Stage({ deck, index }) {
  const s = deck.slides[index]
  return (
    <div className="stagecard">
      {s.image ? (
        <img src={s.image} alt={s.title} />
      ) : (
        <div className="contentpage">
          <span className="slidecount">
            {deck.language === 'en' ? 'SLIDE' : 'SLIDE'} {String(index + 1).padStart(2, '0')} /{' '}
            {deck.slides.length}
          </span>
          <h2>{s.title}</h2>
          <p className={s.body.length > 180 ? 'longtxt' : ''}>{s.body}</p>
        </div>
      )}
    </div>
  )
}
export function Rehearse({
  deck,
  index,
  setIndex,
  complete,
  audioReady,
  editSlide,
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
    target = timings(deck),
    sum = seconds.reduce((a, b) => a + b, 0),
    left = deck.minutes * 60 - sum,
    remaining = target[index] - seconds[index]
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
  const flush = () => {
    if (due.current !== null) {
      const now = performance.now()
      times.current[at.current] += (now - due.current) / 1000
      due.current = now
      setSeconds([...times.current])
    }
  }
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
    if (busy) return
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
  function move(n) {
    flush()
    const to = clamp(n, 0, deck.slides.length - 1)
    at.current = to
    setIndex(to)
  }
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
  }, [live])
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
    if (e.key === 'Escape') setExpanded(false)
  })
  if (page !== 'studio') return null
  return (
    <div className={expanded ? 'practice-full' : ''}>
      <Heading
        title={deck.title}
        eyebrow={
          '発表練習　／　' + deck.minutes + '分 ・ ' + (deck.language === 'ja' ? '日本語' : 'English')
        }
      >
        <Btn
          variant="ghost"
          icon={expanded ? Minimize2 : Maximize2}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? '通常表示' : '集中表示'}
        </Btn>
        {!started && !busy && <Btn onClick={settings}>発表の設定</Btn>}
        {!started && (
          <Btn icon={FolderOpen} onClick={() => go('library')}>
            資料を変更
          </Btn>
        )}
      </Heading>
      <div className="coach">
        <div className="stack">
          <div className="compact-clock">
            <div className="between">
              <b className={left < 0 ? 'red' : ''}>
                {left < 0 ? '超過' : '残り'}　{clock(Math.ceil(Math.abs(left)))}
              </b>
              <span className={remaining < 0 ? 'red' : ''}>
                {live ? '計測中' : 'ページ'}　{clock(seconds[index])} / {clock(target[index])}
              </span>
            </div>
            <Meter label="残り時間の目安" value={sum} max={deck.minutes * 60} />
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
                disabled={busy}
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
          {err && (
            <div role="alert" className="notice red">
              {err}
            </div>
          )}
          <Section
            title="話すこと"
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
        <div className="stack">
          <Section
            className="stack compact timer-wide"
            title={left < 0 ? '持ち時間を超過' : '残り時間'}
            actions={
              <Tag tone={live ? 'green' : 'gray'}>
                {live ? '計測中' : started ? '停止中' : '準備完了'}
              </Tag>
            }
          >
            <div className={'timevalue ' + (left <= 0 ? 'red' : left < 30 ? 'amber' : '')}>
              {left < 0 ? '+' : ''}
              {clock(Math.ceil(Math.abs(left)))}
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
            <Section title="音声オプション" className="stack compact">
              <label className="check">
                <input
                  type="checkbox"
                  disabled={!navigator.mediaDevices || !window.MediaRecorder}
                  checked={mic}
                  onChange={(e) => setMic(e.target.checked)}
                />
                音声を録音
              </label>
              <small>録音は練習後に手動で保存できます。</small>
              <label className="check">
                <input
                  type="checkbox"
                  disabled={!Speech}
                  checked={transcribe}
                  onChange={(e) => setTranscribe(e.target.checked)}
                />
                ブラウザで文字起こし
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
          <Section title="次へのつなぎ">
            <p>{bridge(deck, index)}</p>
          </Section>
          {!started && (
            <Btn icon={MessageCircle} onClick={() => go('questions')}>
              このスライドで質疑練習
            </Btn>
          )}
        </div>
      </div>
    </div>
  )
}
