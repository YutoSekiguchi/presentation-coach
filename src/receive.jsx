// One in-memory handoff. The fragment contains an expiring, random channel
// name. No filename, source URL, or document is placed in the location.
import { useEffect, useRef, useState } from 'react'
import { Dialog, useApp, useEditing } from './ui'
import cfg from './config.js'

export function ReceiveMaterial({ receive, action, context = '' }) {
  const { mode } = useApp()
  const [id, reset] = useState(() => new URLSearchParams(location.hash.slice(1)).get('transfer') || '')
  const [offer, show] = useState(null)
  const [error, warn] = useState('')
  const [pending, start] = useState(false)
  const channel = useRef()
  const promise = useRef(null)
  useEditing(pending, 'Research OS の資料を読み込んでいます。')
  useEffect(() => {
    if (mode !== 'personal' || !/^[0-9a-f-]{36}$/.test(id)) return
    if (!window.BroadcastChannel) {
      warn('このブラウザでは直接受け取れません。元のファイルを選んでください。')
      return
    }
    const bc = new BroadcastChannel('research-os/' + cfg.name + '/' + id)
    channel.current = bc
    const fail = () => {
      const text = 'Research OS で資料を開き直して、もう一度お試しください。'
      if (promise.current) promise.current.reject(Error(text))
      else warn(text)
    }
    const noOffer = setTimeout(fail, 8500)
    let expiry
    bc.onmessage = ({ data }) => {
      if (!data) return
      if (
        data.type === 'offer' &&
        typeof data.name === 'string' &&
        Number.isFinite(data.size) &&
        data.size <= 60 * 1048576
      ) {
        clearTimeout(noOffer)
        show(data)
        expiry = setTimeout(fail, 110000)
      } else if (
        data.type === 'file' &&
        promise.current &&
        data.file instanceof File &&
        data.file.size <= 60 * 1048576
      ) {
        clearTimeout(expiry)
        promise.current.resolve(data.file)
      } else if (data.type === 'failed') fail()
    }
    bc.onmessageerror = fail
    bc.postMessage({ type: 'ready' })
    return () => {
      clearTimeout(expiry)
      clearTimeout(noOffer)
      bc.postMessage({ type: 'cancel' })
      bc.close()
      channel.current = null
    }
  }, [id, mode])
  const dismiss = () => {
    history.replaceState(null, '', location.pathname + location.search)
    reset('')
    show(null)
    warn('')
  }
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return null
  if (mode !== 'personal')
    return <div className="notice">「自分用」に切り替えると Research OS の資料を受け取れます。</div>
  if (error)
    return (
      <Dialog title="資料を受け取れません" close={dismiss}>
        <p role="alert">{error}</p>
      </Dialog>
    )
  if (!offer)
    return (
      <div role="status" className="notice">
        Research OS と接続しています…
      </div>
    )
  return (
    <Dialog
      title="Research OS から開く"
      close={() => {
        if (!pending) dismiss()
      }}
      disabled={pending}
      save={pending ? '読み込み中…' : action}
      submit={async () => {
        if (pending || !channel.current) return
        start(true)
        let guard
        try {
          const file = await new Promise((resolve, reject) => {
            guard = setTimeout(() => reject(Error('受け取りがタイムアウトしました。')), 25000)
            promise.current = { resolve, reject }
            channel.current.postMessage({ type: 'request' })
          })
          clearTimeout(guard)
          if (file.name !== offer.name || file.size !== offer.size)
            throw Error('ファイルが一致しません。')
          await receive(file, offer)
          dismiss()
        } catch (e) {
          warn(e.message || 'ファイルを確認してください。')
        } finally {
          clearTimeout(guard)
          promise.current = null
          start(false)
        }
      }}
    >
      <p className="pre">
        <strong>{offer.name}</strong>
      </p>
      <p>{context}</p>
      <p className="muted">
        選んだ1件だけをこのブラウザ内で受け取ります。変更は Research OS の原本に反映されません。
      </p>
    </Dialog>
  )
}
