import { useState, useEffect, useMemo } from 'react'
import { Btn, Section, Heading, Field, Tag, useApp, useEditing } from './ui'
import { Save, Copy, ArrowRight, AudioLines, Lightbulb, Quote } from 'lucide-react'
import { uid, download } from './data'
import { questionTypes, questionFor, promptFor, followUp } from './model'
export default function Questions({ deck, index, setIndex }) {
  const { data, set, notify } = useApp(),
    [k, setK] = useState(0),
    [answer, setAnswer] = useState(''),
    [custom, setCustom] = useState(''),
    [drill, setDrill] = useState(false),
    [working, setWorking] = useState(false),
    [err, setErr] = useState(''),
    [availability, setAvailability] = useState('unavailable'),
    [copied, setCopied] = useState(false)
  const info = questionFor(deck, index, k),
    question = custom || info.question
  useEditing(!!answer.trim(), '質疑の回答がまだ保存されていません。', true)
  const opts = useMemo(
    () => ({
      expectedInputs: [
        {
          type: 'text',
          languages: ['ja', 'en'],
        },
      ],
      expectedOutputs: [
        {
          type: 'text',
          languages: [deck.language],
        },
      ],
    }),
    [deck.language],
  )
  useEffect(() => {
    let active = true
    window.LanguageModel?.availability?.(opts)
      .then((s) => {
        if (active) setAvailability(s)
      })
      .catch(() => {})
    return () => {
      active = false
      window.speechSynthesis?.cancel()
    }
  }, [opts])
  useEffect(() => {
    window.speechSynthesis?.cancel()
    setCustom('')
    setDrill(false)
    setAnswer('')
    setErr('')
    setCopied(false)
  }, [index, k])
  function log() {
    if (!answer.trim()) return
    set((d) => ({
      ...d,
      qa: [
        {
          id: uid(),
          deck: deck.id,
          title: deck.title,
          slide: index + 1,
          question,
          answer,
          at: new Date().toISOString(),
        },
        ...d.qa,
      ],
    }))
    notify('回答を記録しました')
  }
  async function ask() {
    setWorking(true)
    setErr('')
    let session
    try {
      session = await window.LanguageModel.create(opts)
      const result = await session.prompt(promptFor(deck, index, answer, question))
      if (!result?.trim()) throw Error()
      log()
      setCustom(result.trim())
      setDrill(false)
      setAnswer('')
      setCopied(false)
    } catch {
      setErr('端末のAIを利用できません。「次の質問」で練習を続けられます。')
    } finally {
      session?.destroy()
      setWorking(false)
    }
  }
  function speak() {
    window.speechSynthesis.cancel()
    const o = new SpeechSynthesisUtterance(question)
    o.lang = deck.language === 'ja' ? 'ja-JP' : 'en-US'
    window.speechSynthesis.speak(o)
  }
  const history = data.qa.filter((t) => t.deck === deck.id)
  return (
    <>
      <Heading
        title="質疑応答の練習"
        note={deck.title + ' ・ ' + (deck.language === 'en' ? 'English' : '日本語')}
      />
      <div className="cols">
        <div className="stack">
          <Section className="stack">
            <Field label="質問の対象">
              <select
                disabled={working}
                value={index}
                onChange={(e) => {
                  log()
                  setIndex(Number(e.target.value))
                }}
              >
                {deck.slides.map((s, j) => (
                  <option key={s.id} value={j}>
                    {j + 1}　{s.title}
                  </option>
                ))}
              </select>
            </Field>
            <div className="question-topics" role="group" aria-label="質問の観点">
              {questionTypes.map((type, i) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={!custom && k % questionTypes.length === i}
                  disabled={working}
                  onClick={() => {
                    if (!custom && k % questionTypes.length === i) return
                    log()
                    setK((Math.floor(k / questionTypes.length) + 1) * questionTypes.length + i)
                  }}
                >
                  {type}
                </button>
              ))}
            </div>
            <div className="question-card">
              <div className="between">
                <span className="row tight">
                  <Quote aria-hidden size={19} />
                  <Tag>{custom ? (drill ? '深掘り練習' : '端末AI') : info.type + ' ・ 練習問題'}</Tag>
                </span>
                {window.speechSynthesis && (
                  <Btn variant="small" icon={AudioLines} onClick={speak}>
                    読み上げ
                  </Btn>
                )}
              </div>
              <p className="question-box" aria-live="polite" lang={deck.language}>
                {question}
              </p>
            </div>
            <Field label="自分の回答">
              <textarea
                value={answer}
                disabled={working}
                onChange={(e) => {
                  setAnswer(e.target.value)
                  setCopied(false)
                }}
                rows={5}
                placeholder={
                  deck.language === 'en'
                    ? 'Claim, evidence, limitations…'
                    : '結論、根拠、今回の限界の順に…'
                }
              />
            </Field>
            <details>
              <summary>回答を見直す観点</summary>
              {custom ? '前提・根拠・限界の3つを確認しましょう。' : info.hints}
            </details>
            <div className="between">
              <Btn
                icon={ArrowRight}
                disabled={working}
                onClick={() => {
                  log()
                  setK(k + 1)
                }}
              >
                次の質問
              </Btn>
              <Btn
                variant="primary"
                icon={Save}
                disabled={!answer.trim() || working}
                onClick={() => {
                  log()
                  setAnswer('')
                }}
              >
                回答を保存
              </Btn>
            </div>
            {answer.trim() && (
              <Btn
                variant="soft"
                disabled={working}
                onClick={() => {
                  log()
                  setCustom(followUp(deck, index, answer))
                  setDrill(true)
                  setAnswer('')
                  setCopied(false)
                }}
              >
                回答をもとに深掘りする
              </Btn>
            )}
            <small>質問やスライドを切り替えると、入力した回答を保存します。</small>
          </Section>
          {!!history.length && (
            <Section
              title="回答の記録"
              actions={
                <Btn
                  variant="small"
                  onClick={() =>
                    download(
                      'questions.md',
                      history
                        .map(
                          (item) => '## ' + item.slide + '枚目　' + item.question + '\n\n' + item.answer,
                        )
                        .join('\n\n'),
                    )
                  }
                >
                  書き出す
                </Btn>
              }
            >
              <div className="list">
                {history.map((t) => (
                  <details key={t.id}>
                    <summary>
                      {t.slide}枚目 ・ {t.question}
                    </summary>
                    <p className="pre">{t.answer}</p>
                  </details>
                ))}
              </div>
            </Section>
          )}
        </div>
        <div className="stack">
          <Section title="資料に沿った追加質問" className="stack compact">
            <p>スライドと添付した論文の抜粋から、質問や回答への再質問を作ります。</p>
            {availability === 'available' ? (
              <Btn icon={Lightbulb} disabled={working} onClick={ask}>
                {working ? '生成中…' : answer ? '端末AIで再質問' : '端末AIで出題'}
              </Btn>
            ) : (
              <p className="notice">
                この環境で端末AIは準備されていません。基本の5観点はそのまま使えます。
              </p>
            )}
            {err && (
              <div role="alert" className="notice red">
                {err}
              </div>
            )}
            <details>
              <summary>他のAIで使う依頼文を確認</summary>
              <textarea
                aria-label="依頼文"
                value={promptFor(deck, index, answer, question)}
                readOnly
                rows={8}
              />
              <Btn
                icon={Copy}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(promptFor(deck, index, answer, question))
                    setCopied(true)
                  } catch {
                    setErr('依頼文を選択してコピーしてください。')
                  }
                }}
              >
                {copied ? 'コピーしました' : '依頼文をコピー'}
              </Btn>
              <p className="muted">外部に渡す前に原稿の抜粋と公開範囲を確認してください。</p>
            </details>
          </Section>
          <Section title="いまのスライド">
            <p className="pre">{deck.slides[index].body || deck.slides[index].title}</p>
          </Section>
        </div>
      </div>
    </>
  )
}
