import { ReceiveMaterial } from './receive'
import { ScriptEditor } from './ScriptEditor'
import { rehearsalSummary } from './scriptModel'
import {
  Shortcuts,
  useFinder,
  Boundary,
  Workspace,
  Dialog,
  Btn,
  Tag,
  Heading,
  Field,
  Section,
  Blank,
  FileBtn,
  useApp,
  form,
  required,
} from './ui'
import { useState, useEffect, useMemo, useEffectEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { clock, download, csv, replaceBy, clamp } from './data'
import './app.css'
import {
  Play,
  GalleryHorizontalEnd,
  MessageSquareText,
  History,
  Pencil,
  Trash2,
  Plus,
  FileUp,
  Download,
  ArrowUp,
  ArrowDown,
} from 'lucide-react'
import { demo, empty, validate, createDeck, timings, feedback, slide } from './model'
import { importDeck } from './slides'
import { docs, readDocument, presentation } from './reader'
import Questions from './questions'
import { Stage, Rehearse } from './session'
const nav = [
  ['studio', '練習', Play],
  ['library', '発表資料', GalleryHorizontalEnd],
  ['questions', '質疑応答', MessageSquareText],
  ['history', '練習記録', History],
]
const guide = [
  [
    '発表資料を追加',
    'PDFは画像化して表示します。PowerPointはスライドの文字と発表者ノートを取り込みます。台本を貼り付ける場合は --- の行で区切ってください。',
  ],
  ['時間を決める', '「発表の設定」で持ち時間と言語を決め、各ページの配分の重みを調整します。'],
  [
    'リハーサル',
    '練習開始後、矢印キーでスライド移動。終了・記録で目標と実績を比較します。録音は必要に応じて手動で保存します。',
  ],
  [
    '質疑応答',
    '5種類の練習問題で回答を練ります。対応端末では準備済みのブラウザ内AIで追加質問を作れます。',
  ],
]
const privacy =
  'マイクは任意です。文字起こしをオンにするとブラウザの提供元に音声が送られる場合があります。'
function App() {
  const { page, go, set, data: d, notify, mode } = useApp(),
    [id, setId] = useState(() => new URLSearchParams(location.hash.slice(1)).get('deck') || ''),
    [index, setIndex] = useState(0),
    [dialog, setDialog] = useState(''),
    [editing, setEditing] = useState(0),
    [busy, setBusy] = useState(''),
    [audio, setAudio] = useState(null),
    [hid, setHid] = useState(''),
    [text, setText] = useState(''),
    [attach, setAttach] = useState(null)
  const [activeRun, setRun] = useState(false)
  const deck = d.decks.find((x) => x.id === id) || d.decks[0]
  const current = deck ? clamp(index, 0, deck.slides.length - 1) : 0,
    entry = d.history.find((v) => v.id === hid) || d.history[0]
  const prior =
    entry &&
    d.history
      .slice(d.history.indexOf(entry) + 1)
      .find((other) => other.deck === entry.deck && other.titles.join('|') === entry.titles.join('|'))
  const audioUrl = useMemo(() => (audio ? URL.createObjectURL(audio) : null), [audio])
  useEffect(
    () => () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    },
    [audioUrl],
  )
  const linkToDeck = useEffectEvent(() => {
    const query = new URLSearchParams(location.hash.slice(1))
    const target = query.get('deck')
    if (!target) return
    const requested = d.decks.find((x) => x.id === target)
    if (!requested)
      return notify('指定された発表資料が見つかりません。資料一覧を確認してください。', true)
    if (requested.id !== deck?.id) {
      if (activeRun || busy || dialog || attach || document.querySelector('dialog[open]')) {
        notify('練習や編集中の内容を保持しています。終了後に資料を切り替えてください。', true)
        return
      }
      pick(requested)
    }
    if (
      query.get('script') === '1' &&
      !activeRun &&
      !busy &&
      !dialog &&
      !attach &&
      !document.querySelector('dialog[open]')
    )
      setDialog('script')
    query.delete('script')
    query.delete('deck')
    history.replaceState(
      null,
      '',
      location.pathname + location.search + (query.size ? '#' + query.toString() : ''),
    )
  })
  useEffect(() => {
    const open = () => linkToDeck()
    open()
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [])
  const targets = deck ? timings(deck) : []
  function pick(x, visit = true) {
    setId(x.id)
    setIndex(0)
    if (visit) go('studio')
  }
  function add(x) {
    set((prev) => ({
      ...prev,
      decks: [x, ...prev.decks],
    }))
    setDialog('')
    pick(x, false)
    go('library')
    notify('資料を追加しました。持ち時間と内容を確認してください。')
  }
  function patch(x) {
    set({
      ...d,
      decks: replaceBy(d.decks, x),
    })
  }
  function editSlide(j) {
    setEditing(j)
    setDialog('edit')
  }
  const fileInput = (dropOnly = false) => (
    <FileBtn
      dropOnly={dropOnly}
      disabled={!!busy || activeRun}
      variant="primary"
      icon={FileUp}
      accept=".pdf,.pptx,.txt,.md"
      onFile={async (f) => {
        setBusy('読込中')
        try {
          add({ ...(await importDeck(f, setBusy)), timeUnconfirmed: true })
        } finally {
          setBusy('')
        }
      }}
    >
      資料を読み込む
    </FileBtn>
  )
  const file = fileInput()
  const addText = (
    <Btn icon={Plus} onClick={() => setDialog('create')}>
      テキストで作成
    </Btn>
  )
  const start = (
    <>
      <Heading
        title={{ studio: '発表練習', library: '発表資料', questions: '質疑応答' }[page]}
        note={
          {
            studio: '資料と持ち時間を設定して、スライドごとの時間を記録できます。',
            library: '手元の資料を読み込むか、テキストを区切ってスライドを作れます。',
            questions: '発表内容に沿って日本語・英語の質問に答え、回答を残せます。',
          }[page]
        }
      />
      <Section>
        <Blank
          icon={FileUp}
          welcome
          title="発表資料を追加しましょう"
          note="PDFならスライドの見た目を維持できます。PowerPointではスライドの文字と発表者ノートを取り込みます。"
        >
          {file}
          {addText}
        </Blank>
      </Section>
    </>
  )
  function submit(fd) {
    const f = form(fd)
    if (dialog === 'create') {
      const pages = required(f.body)
        .split(/\r?\n---+\s*\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean)
      if (!pages.length || pages.length > 150) throw Error('1〜150枚にしてください。')
      add(createDeck(required(f.title), pages, Number(f.minutes)))
    }
    if (dialog === 'settings')
      patch({
        ...deck,
        title: required(f.title),
        language: f.language,
        minutes: Number(f.minutes),
        timeUnconfirmed: false,
        paper: f.paper,
      })
    if (dialog === 'edit') {
      const arr = deck.slides.slice()
      const base = arr[editing] || slide('', editing)
      arr[editing] = {
        ...base,
        ...f,
        title: required(f.title),
        weight: Number(f.weight),
      }
      patch({
        ...deck,
        slides: arr,
      })
    }
    setDialog('')
  }
  const move = (j, k) => {
    const arr = deck.slides.slice()
    const [s] = arr.splice(j, 1)
    arr.splice(k, 0, s)
    patch({
      ...deck,
      slides: arr,
    })
    setIndex(k)
  }
  const sheet = deck?.slides[editing]
  const record = (x) => {
    set(
      (prev) => ({
        ...prev,
        history: [x, ...prev.history],
      }),
      true,
      () => {
        if (mode !== 'personal' || window.parent === window || location.search !== '?workspace=1') return
        try {
          if (window.parent.document.documentElement.dataset.product === 'research-os')
            window.parent.postMessage(rehearsalSummary(x), location.origin)
        } catch {
          /* A standalone record does not depend on a host. */
        }
      },
    )
    setHid(x.id)
    setAudio(null)
    go('history')
  }
  useFinder(() =>
    activeRun
      ? []
      : [
          ...d.decks.map((x) => ({
            label: x.title,
            type: '発表資料',
            action: () => pick(x),
          })),
          ...d.decks.flatMap((x) =>
            x.slides.map((s, j) => ({
              label: s.title,
              text: x.title + ' ' + s.notes,
              type: j + 1 + '枚目',
              action: () => {
                pick(x)
                setIndex(j)
              },
            })),
          ),
          ...d.history.map((r) => ({
            label: r.title + ' ・ ' + clock(r.total),
            type: '記録',
            action: () => {
              setHid(r.id)
              go('history')
            },
          })),
        ],
  )
  return (
    <>
      {!activeRun && (
        <ReceiveMaterial
          action="練習で使う"
          context="発表資料に追加します。すでに同じ版を取り込んだ場合は、その練習画面が開きます。"
          receive={async (file, source) => {
            const prior = d.decks.find((deck) => deck.researchVersion === source.version)
            if (prior) {
              pick(prior)
              notify('登録済みの資料を開きました')
              return
            }
            if (!/\.(pdf|txt|pptx|md)$/i.test(file.name))
              throw Error('PDF、PPTX、テキストを選んでください。')
            try {
              setBusy('読込中')
              const result = await importDeck(file, setBusy)
              add({ ...result, researchVersion: source.version, timeUnconfirmed: true })
            } finally {
              setBusy('')
            }
          }}
        />
      )}
      {!activeRun && (
        <Shortcuts
          title="発表資料"
          icon={GalleryHorizontalEnd}
          items={d.decks.slice(0, 4).map((x) => ({
            label: x.title,
            selected: x === deck && page === 'studio',
            action: () => pick(x),
          }))}
          more={() => go('library')}
        />
      )}
      {attach && deck?.id === attach.id && (
        <Dialog
          title="発表者ノートを確認"
          close={() => setAttach(null)}
          wide
          save="この資料に反映"
          submit={() => {
            const slides = deck.slides.map((x, i) => ({
              ...x,
              notes: attach.rows[i]?.notes || x.notes,
            }))
            patch({
              ...deck,
              slides,
            })
            setAttach(null)
            notify('ノートを反映しました')
          }}
        >
          <p>
            {attach.name} ・ ノート {attach.rows.filter((t) => t.notes).length}枚
          </p>
          <div className="notice">
            ページの順番を確認してください。ノートがあるページのメモを置き換えます。空欄は現在のメモを維持します。
          </div>
          <div className="list">
            {attach.rows.map((r, i) => (
              <article key={i}>
                <b>
                  {i + 1}. {deck.slides[i]?.title}
                </b>
                <div>
                  <small>元のスライド　{r.text.split('\n')[0].slice(0, 100) || '見出しなし'}</small>
                </div>
                <p className="pre">{r.notes || '変更なし'}</p>
              </article>
            ))}
          </div>
        </Dialog>
      )}
      {deck && page === 'studio' && !activeRun && fileInput(true)}
      {busy && (
        <div className="notice" role="status">
          読み込み中　{busy}
        </div>
      )}
      {deck ? (
        <Rehearse
          key={deck.id + '-' + deck.slides.length + '-' + deck.minutes}
          deck={deck}
          index={current}
          setIndex={setIndex}
          complete={record}
          activity={setRun}
          settings={() => {
            setText(deck.paper)
            setDialog('settings')
          }}
          editSlide={editSlide}
          script={() => setDialog('script')}
          audioReady={setAudio}
          loading={!!busy}
        />
      ) : (
        page !== 'history' && start
      )}
      {page !== 'studio' && activeRun && (
        <>
          {page === 'library' && <Heading title="発表資料" />}
          <div className="notice between">
            <span>計測を一時停止しました。資料を変更する前に練習を終了してください。</span>
            <Btn onClick={() => go('studio')}>練習に戻る</Btn>
          </div>
        </>
      )}
      {page === 'library' && deck && !activeRun && (
        <>
          <Heading
            title="発表資料"
            note="PDFはスライド画像、PPTX・Markdown・テキストは文字を読み込みます。"
          >
            {addText}
            {file}
          </Heading>
          <div className="split">
            <div className="stack">
              <Section title="資料を選択">
                <div className="stack compact">
                  {d.decks.map((x) => (
                    <button
                      key={x.id}
                      className={'item ' + (deck.id === x.id ? 'selected' : '')}
                      onClick={() => pick(x, false)}
                    >
                      <h3>{x.title}</h3>
                      <small>
                        {x.slides.length}枚 ・ {x.timeUnconfirmed ? '初期値 ' : ''}
                        {x.minutes}分 ・ {x.language === 'en' ? 'English' : '日本語'}
                      </small>
                    </button>
                  ))}
                </div>
              </Section>
              <p className="muted">
                レイアウトや図のある資料はPDFで開くと、そのまま練習できます。PDFは120枚、60 MBまで。
              </p>
            </div>
            <div className="stack">
              <Section
                className="stack"
                title={deck.title}
                actions={
                  <Btn
                    icon={Pencil}
                    onClick={() => {
                      setText(deck.paper)
                      setDialog('settings')
                    }}
                  >
                    発表の設定
                  </Btn>
                }
              >
                <div className="between">
                  <small>
                    {deck.timeUnconfirmed ? '初期値 ' : ''}
                    {deck.minutes}分 ・ {deck.slides.length}枚 ・ 論文{deck.paper ? 'あり' : '未設定'}
                  </small>
                  <Btn icon={Play} variant="primary" onClick={() => go('studio')}>
                    練習画面へ
                  </Btn>
                </div>
                {deck.sourceLabel && <small>{deck.sourceLabel}</small>}
                <Stage deck={deck} index={current} />
                <div className="stack compact">
                  <div className="between">
                    <b>
                      発表者ノート　{deck.slides.filter((t) => t.notes?.trim()).length} /{' '}
                      {deck.slides.length}枚
                    </b>
                    <FileBtn
                      accept=".pptx"
                      onFile={async (f) => {
                        const rows = await presentation(f)
                        if (rows.length !== deck.slides.length)
                          throw Error(
                            'PPTXは' +
                              rows.length +
                              '枚、現在の資料は' +
                              deck.slides.length +
                              '枚です。枚数が同じファイルを選択してください。',
                          )
                        if (rows.some((x) => x.notes.length > 30000))
                          throw Error('1枚あたり3万文字以内にしてください。')
                        if (!rows.some((x) => x.notes))
                          throw Error('発表者ノートを検出できませんでした。')
                        setAttach({
                          id: deck.id,
                          rows,
                          name: f.name,
                        })
                      }}
                    >
                      PPTXのノートを反映
                    </FileBtn>
                  </div>
                  <small>
                    PDFの見た目を保ったまま、同じ順番のPowerPointから話す内容を追加できます。
                  </small>
                  {deck.slides[current].notes && (
                    <details key={current}>
                      <summary>{current + 1}枚目のノートを見る</summary>
                      <p className="pre">{deck.slides[current].notes}</p>
                    </details>
                  )}
                </div>
                <div className="source-list stack compact">
                  {deck.slides.map((t, j) => (
                    <div className="row nowrap" key={t.id}>
                      <button
                        className={'item grow ' + (current === j ? 'selected' : '')}
                        onClick={() => setIndex(j)}
                      >
                        <small>
                          {j + 1}枚目 ・ 目標 {clock(targets[j])}
                        </small>
                        <h3>{t.title}</h3>
                      </button>
                      <div className="row tight">
                        <Btn
                          icon={ArrowUp}
                          variant="icon ghost"
                          aria-label="上に移動"
                          onClick={() => move(j, j - 1)}
                          disabled={!j}
                        />
                        <Btn
                          icon={ArrowDown}
                          variant="icon ghost"
                          aria-label="下に移動"
                          onClick={() => move(j, j + 1)}
                          disabled={j === deck.slides.length - 1}
                        />
                        <Btn
                          icon={Pencil}
                          variant="icon"
                          aria-label={'スライド' + (j + 1) + 'を編集'}
                          onClick={() => editSlide(j)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="between">
                  <Btn icon={Plus} onClick={() => editSlide(deck.slides.length)}>
                    スライドを追加
                  </Btn>
                  <Btn
                    variant="ghost warning"
                    icon={Trash2}
                    onClick={() => {
                      if (
                        confirm('この資料と付属の質疑記録を削除しますか？練習の時間記録は残ります。')
                      ) {
                        set({
                          ...d,
                          decks: d.decks.filter((x) => x.id !== deck.id),
                          qa: d.qa.filter((x) => x.deck !== deck.id),
                        })
                        setIndex(0)
                      }
                    }}
                  >
                    資料を削除
                  </Btn>
                </div>
              </Section>
            </div>
          </div>
        </>
      )}
      {page === 'questions' && deck && (
        <Questions key={deck.id} deck={deck} index={current} setIndex={setIndex} />
      )}
      {page === 'history' && (
        <>
          <Heading title="練習記録" note="目標の時間と、実際に話した時間を比べましょう。">
            {entry && (
              <Btn
                icon={Download}
                onClick={() =>
                  csv('practice.csv', [
                    ['ページ', 'タイトル', '目標（秒）', '実績（秒）'],
                    ...entry.times.map((t, i) => [
                      i + 1,
                      entry.titles[i],
                      entry.targets[i],
                      t.toFixed(2),
                    ]),
                  ])
                }
              >
                CSVを保存
              </Btn>
            )}
          </Heading>
          {entry ? (
            <div className="split">
              <Section title="記録を選択">
                <div className="stack compact">
                  {d.history.map((h) => (
                    <button
                      key={h.id}
                      className={'item ' + (h.id === entry.id ? 'selected' : '')}
                      onClick={() => setHid(h.id)}
                    >
                      <h3>{h.title}</h3>
                      <small>
                        {new Date(h.at).toLocaleString('ja-JP')} ・ {clock(h.total)}
                      </small>
                    </button>
                  ))}
                </div>
              </Section>
              <div className="stack">
                <Section
                  className="stack"
                  title={entry.title}
                  actions={
                    <Tag tone={entry.total > entry.limit ? 'amber' : 'green'}>
                      {clock(entry.total)} / {clock(entry.limit)}
                    </Tag>
                  }
                >
                  <div className="notice">
                    {feedback(entry).map((t) => (
                      <p key={t}>{t}</p>
                    ))}
                  </div>
                  {prior && (
                    <div className="between">
                      <b>同じ構成の前回　{clock(prior.total)}</b>
                      <Tag tone="gray">
                        {Math.round(Math.abs(entry.total - prior.total))}秒{' '}
                        {entry.total < prior.total ? '短縮' : '増加'}
                      </Tag>
                    </div>
                  )}
                  <small>バーは実績、縦線は目標時間を示します。</small>
                  {entry.times.map((v, j) => {
                    const scale = Math.max(1, ...entry.targets, ...entry.times)
                    return (
                      <div key={j} className="stack compact">
                        <div className="between">
                          <span className="grow">
                            {j + 1}. {entry.titles[j]}
                          </span>
                          <small>
                            {clock(v)} / {clock(entry.targets[j])}
                          </small>
                        </div>
                        {prior && (
                          <small>
                            前回 {clock(prior.times[j])} ・ 差 {v - prior.times[j] > 0 ? '+' : ''}
                            {Math.round(v - prior.times[j])}秒
                          </small>
                        )}
                        <div className={'time-track ' + (v > entry.targets[j] ? 'over' : '')}>
                          <i
                            style={{
                              width: (v * 100) / scale + '%',
                            }}
                          />
                          <b
                            style={{
                              left: (entry.targets[j] * 100) / scale + '%',
                            }}
                          />
                        </div>
                      </div>
                    )
                  })}
                  <details key={entry.id}>
                    <summary>文字起こしを入力・修正する</summary>
                    <form
                      className="stack compact"
                      onSubmit={(e) => {
                        e.preventDefault()
                        const value = new FormData(e.currentTarget).get('transcript').trim()
                        set({
                          ...d,
                          history: replaceBy(d.history, {
                            ...entry,
                            transcript: value,
                          }),
                        })
                        notify('話速の目安を更新しました')
                      }}
                    >
                      <Field
                        label="話した内容"
                        hint="認識結果や手元の発表記録を貼り付けてください。記録時間と合わせて話速を求めます。"
                      >
                        <textarea
                          key={entry.transcript}
                          defaultValue={entry.transcript}
                          name="transcript"
                          maxLength={150000}
                        />
                      </Field>
                      <Btn type="submit">話速を再計算</Btn>
                    </form>
                  </details>
                  {entry.transcript && (
                    <details>
                      <summary>文字起こし</summary>
                      <p className="pre">{entry.transcript}</p>
                    </details>
                  )}
                  {entry === d.history[0] && audioUrl && (
                    <div className="stack">
                      <audio
                        style={{
                          width: '100%',
                        }}
                        controls
                        src={audioUrl}
                      />
                      <Btn
                        icon={Download}
                        onClick={() =>
                          download('practice.' + (audio.type.includes('mp4') ? 'm4a' : 'webm'), audio)
                        }
                      >
                        録音を保存
                      </Btn>
                      <small>録音はこの画面を再読み込みするか、次の練習を記録すると消えます。</small>
                    </div>
                  )}
                  <div className="between">
                    <Btn
                      icon={Trash2}
                      variant="ghost warning"
                      onClick={() => {
                        if (confirm('この記録を削除しますか？')) {
                          if (entry === d.history[0]) setAudio(null)
                          set({
                            ...d,
                            history: d.history.filter((h) => h.id !== entry.id),
                          })
                        }
                      }}
                    >
                      記録を削除
                    </Btn>
                    <Btn
                      variant="primary"
                      disabled={activeRun || !d.decks.some((x) => x.id === entry.deck)}
                      onClick={() => pick(d.decks.find((x) => x.id === entry.deck))}
                    >
                      もう一度練習
                    </Btn>
                  </div>
                </Section>
              </div>
            </div>
          ) : (
            <Section>
              <Blank
                icon={History}
                title="最初の練習を記録しましょう"
                note="練習を終えると、スライドごとの所要時間や目標との差を振り返れます。"
              >
                <Btn onClick={() => go('studio')}>練習画面へ</Btn>
              </Blank>
            </Section>
          )}
        </>
      )}
      {dialog === 'script' && deck && (
        <ScriptEditor
          key={deck.id}
          deck={deck}
          index={current}
          save={patch}
          history={d.history}
          close={(practice) => {
            setDialog('')
            if (practice === true) {
              setIndex(0)
              go('studio')
            }
          }}
        />
      )}
      {dialog && dialog !== 'script' && (
        <Dialog
          title={
            {
              settings: '発表の設定',
              edit: 'スライドとメモ',
              create: 'テキストから発表を作成',
            }[dialog]
          }
          close={() => setDialog('')}
          submit={submit}
          extra={
            dialog === 'edit' &&
            sheet &&
            deck.slides.length > 1 && (
              <Btn
                icon={Trash2}
                variant="ghost warning"
                onClick={() => {
                  if (confirm('このスライドを削除しますか？')) {
                    patch({
                      ...deck,
                      slides: deck.slides.filter((_, i) => i !== editing),
                    })
                    setDialog('')
                  }
                }}
              >
                削除
              </Btn>
            )
          }
        >
          <Field label="タイトル">
            <input
              name="title"
              defaultValue={dialog === 'edit' ? sheet?.title : dialog === 'settings' ? deck.title : ''}
              required
              maxLength={200}
            />
          </Field>
          {dialog !== 'edit' && (
            <Field label="持ち時間（分）">
              <input
                type="number"
                required
                min="1"
                max="240"
                step="0.5"
                name="minutes"
                defaultValue={dialog === 'settings' ? deck.minutes : 10}
              />
            </Field>
          )}
          {dialog === 'create' && (
            <Field
              label="スライド本文"
              hint="各ページは1行目が見出しです。区切りは --- だけの行にします。"
            >
              <textarea
                name="body"
                rows={8}
                required
                placeholder={'研究の背景\nなぜ重要か\n---\n目的\n明らかにしたいこと'}
              />
            </Field>
          )}
          {dialog === 'settings' && (
            <>
              <Field label="発表言語">
                <select name="language" defaultValue={deck.language}>
                  <option value="ja">日本語</option>
                  <option value="en">English</option>
                </select>
              </Field>
              <FileBtn
                accept={docs}
                onFile={async (f) => {
                  const value = await readDocument(f)
                  if (value.length > 180000) throw Error('18万字以内の本文を使用してください。')
                  setText(value)
                }}
              >
                論文を添付する
              </FileBtn>
              <Field label="質疑用の論文本文（任意）">
                <textarea name="paper" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
              </Field>
            </>
          )}
          {dialog === 'edit' && (
            <>
              <Field
                label="本文"
                hint={
                  sheet?.image ? 'PDFの見た目は変わりません。質疑で使うテキストを調整できます。' : ''
                }
              >
                <textarea name="body" defaultValue={sheet?.body} />
              </Field>
              <Field label="発表者メモ">
                <textarea name="notes" defaultValue={sheet?.notes} />
              </Field>
              <Field label="時間配分の重み" hint="2にすると重み1のスライドの約2倍の時間を割り当てます。">
                <input
                  type="number"
                  name="weight"
                  required
                  min="0.1"
                  max="100"
                  step="0.1"
                  defaultValue={sheet?.weight || 1}
                />
              </Field>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(
  <Boundary>
    <Workspace
      {...{
        App,
        demo,
        empty,
        validate,
        nav,
        guide,
        privacy,
      }}
    />
  </Boundary>,
)
