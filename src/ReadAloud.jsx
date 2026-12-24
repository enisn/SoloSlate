import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, SkipBack, SkipForward, Square, X } from 'lucide-react'
import { markPassage, readingMap } from './reading-map'

const supported = !!window.speechSynthesis?.getVoices && !!window.SpeechSynthesisUtterance
const language = (tag) => tag.split(/[-_]/)[0].toLowerCase()

function groupVoices(voices) {
  const groups = new Map()
  for (const voice of voices) {
    const code = language(voice.lang)
    if (!groups.has(code)) groups.set(code, [])
    groups.get(code).push(voice)
  }
  const names = Intl.DisplayNames && new Intl.DisplayNames([navigator.language], { type: 'language' })
  const languages = Array.from(groups.keys(), (code) => ({
    code,
    label: names && /^[a-z]{2,3}$/.test(code) ? names.of(code) : code || 'Other',
  }))
  languages.sort((a, b) => a.label.localeCompare(b.label))
  return { groups, languages }
}

function localVoices() {
  return supported ? speechSynthesis.getVoices().filter((voice) => voice.localService === true) : []
}

export function ReadAloud({ article, onClose }) {
  const player = useRef(null)
  const [map, setMap] = useState(null)
  const [selection, setSelection] = useState(null)
  const [follow, setFollow] = useState(true)
  const [dragging, setDragging] = useState(false)
  const [cursor, setCursor] = useState({ index: 0, offset: 0 })
  const { index } = cursor
  const parts = map?.parts || []
  const part = parts[index]
  const [voices, setVoices] = useState(localVoices)
  const [loading, setLoading] = useState(!voices.length)
  const [choice, setChoice] = useState(null)
  const [rate, setRate] = useState(1)
  const [status, setStatus] = useState('idle')
  const offset = useRef(0)
  const currentMap = useRef(null)
  const { groups, languages } = useMemo(() => groupVoices(voices), [voices])
  const voice =
    voices.find((v) => v.voiceURI === choice) ||
    voices.find((v) => v.lang === navigator.language) ||
    groups.get(language(navigator.language))?.[0] ||
    voices.find((v) => v.default) ||
    voices[0]

  useLayoutEffect(() => {
    // React can replace inline links when the workspace refreshes.
    const root = article.current
    const refresh = () => {
      currentMap.current = readingMap(root)
      setMap(currentMap.current)
      setSelection(currentMap.current.selectionStart())
    }
    refresh()
    const observer = new MutationObserver(refresh)
    observer.observe(root, { subtree: true, childList: true, characterData: true })
    return () => observer.disconnect()
  }, [article])

  useEffect(() => {
    const update = () => setSelection(map?.selectionStart())
    document.addEventListener('selectionchange', update)
    return () => document.removeEventListener('selectionchange', update)
  }, [map])

  function seek(index, start = 0, play = false) {
    offset.current = start
    setCursor({ index, offset: start })
    setStatus(play || status === 'playing' ? 'playing' : 'ready')
  }

  const showPosition = status !== 'idle' && status !== 'finished'
  useLayoutEffect(() => {
    if (!showPosition || !part || cursor.offset >= part.text.length) return
    const range = map.range(part.start + cursor.offset, part.start + part.text.length)
    return markPassage(range, player.current, follow && !dragging)
  }, [map, part, cursor, showPosition, follow, dragging])

  useEffect(() => {
    if (!supported) return
    const refresh = () => setVoices(localVoices())
    speechSynthesis.addEventListener('voiceschanged', refresh)
    refresh()
    const timeout = setTimeout(() => setLoading(false), 1000)
    return () => {
      clearTimeout(timeout)
      speechSynthesis.removeEventListener('voiceschanged', refresh)
    }
  }, [])

  useLayoutEffect(() => {
    if (status !== 'playing' || dragging || !part) return
    if (!voice) {
      setStatus('paused')
      return
    }
    // Some engines treat pause as cancel. Resume at the last reported word,
    // or repeat just this short passage if word boundaries are unavailable.
    const start = offset.current
    const speech = new SpeechSynthesisUtterance(part.text.slice(start))
    speech.voice = voice
    speech.lang = voice.lang
    speech.rate = rate
    speech.onboundary = (event) => {
      if (!Number.isInteger(event.charIndex) || event.charIndex < 0 || event.charIndex >= speech.text.length)
        return
      offset.current = start + event.charIndex
      if (!CSS.highlights || event.name === 'sentence') return
      const rest = speech.text.slice(event.charIndex)
      const length = event.charLength || rest.match(/^\S+/)?.[0].length
      if (!length) return
      const from = part.start + offset.current
      const word = currentMap.current.range(from, from + Math.min(length, rest.length))
      CSS.highlights.set('spoken-word', new Highlight(word))
    }
    let ended = false
    speech.onend = () => {
      ended = true
      offset.current = 0
      if (index + 1 < parts.length) setCursor({ index: index + 1, offset: 0 })
      else {
        setCursor({ index: 0, offset: 0 })
        setStatus('finished')
      }
    }
    speech.onerror = () => setStatus('error')
    try {
      speechSynthesis.speak(speech)
    } catch {
      setStatus('error')
    }
    return () => {
      speech.onboundary = speech.onend = speech.onerror = null
      CSS.highlights?.delete('spoken-word')
      if (!ended) speechSynthesis.cancel()
    }
  }, [cursor, index, part?.text, part?.start, parts.length, status, voice, rate, dragging])

  let unavailable = ''
  if (!supported) unavailable = 'This browser does not support reading aloud.'
  else if (!map) unavailable = 'Preparing document…'
  else if (!parts.length) unavailable = 'There is no text to read.'
  else if (!voice)
    unavailable = loading
      ? 'Looking for local voices…'
      : 'No local voices available. Check your device’s speech settings or try another browser.'
  const messages = {
    error: 'Could not read aloud. Try another voice or press Play to retry.',
    finished: 'Finished reading.',
    paused: 'Paused',
  }
  const position = status === 'finished' ? parts.length : index + 1
  const playing = status === 'playing'
  return (
    <div
      ref={player}
      className="row wrap read-aloud"
      role="group"
      aria-label="Read aloud"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      {!unavailable && (
        <>
          <button
            className="icon"
            aria-label="Previous passage"
            title="Previous passage"
            disabled={position <= 1}
            onClick={() => seek(position - 2)}
          >
            <SkipBack />
          </button>
          <button autoFocus className="primary" onClick={() => setStatus(playing ? 'paused' : 'playing')}>
            {playing ? <Pause /> : <Play />}
            {playing ? 'Pause' : status === 'paused' ? 'Resume' : 'Play'}
          </button>
          <button
            className="icon"
            aria-label="Next passage"
            title="Next passage"
            disabled={position >= parts.length}
            onClick={() => seek(position)}
          >
            <SkipForward />
          </button>
          <button
            disabled={status === 'idle' || status === 'finished'}
            onClick={() => {
              offset.current = 0
              setCursor({ index: 0, offset: 0 })
              setStatus('idle')
            }}
          >
            <Square /> Stop
          </button>
          {languages.length > 1 && (
            <select
              aria-label="Voice language"
              value={language(voice.lang)}
              onChange={(e) => setChoice(groups.get(e.target.value)[0].voiceURI)}
            >
              {languages.map(({ code, label }) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          )}
          <select
            className="local-voice"
            aria-label="Local voice"
            value={voice.voiceURI}
            onChange={(e) => setChoice(e.target.value)}
          >
            {groups.get(language(voice.lang)).map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
          <select aria-label="Reading speed" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
            {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
        </>
      )}
      <button className="icon" autoFocus={!!unavailable} aria-label="Close reader" onClick={onClose}>
        <X />
      </button>
      {!unavailable && (
        <div className="row wrap reading-position">
          <input
            type="range"
            aria-label="Reading position"
            aria-valuetext={`Passage ${position} of ${parts.length}`}
            min={1}
            max={parts.length}
            disabled={parts.length === 1}
            value={position}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              setDragging(true)
            }}
            onLostPointerCapture={() => setDragging(false)}
            onChange={(e) => seek(Number(e.target.value) - 1)}
          />
          <small>
            {position} / {parts.length}
          </small>
          <label className="row">
            <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
            Auto-scroll
          </label>
          {selection ? (
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                window.getSelection().removeAllRanges()
                seek(selection.index, selection.offset, true)
              }}
            >
              Read from here
            </button>
          ) : (
            <small>Select text to jump</small>
          )}
        </div>
      )}
      <span role="status">{unavailable || messages[status]}</span>
    </div>
  )
}
