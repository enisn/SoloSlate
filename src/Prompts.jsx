import React, { useState } from 'react'
import { Bot, Check, Copy } from 'lucide-react'
import { Dialog, OpenInApp, useProject } from './common'

export const actions = {
  setup: 'Organize this project',
  inbox: 'Review pending ideas',
  createCanvas: 'Create a canvas',
  createBoard: 'Create a board',
  discover: 'Find project documents',
  preview: 'Open a side preview',
}

const reviewTitle =
  'On first review, improve only titles marked `titleSource: auto` and remove that marker. Keep filenames unchanged.'

// Only project-relative references and explicitly entered names go on the clipboard.
export function buildPrompt(action, { name = '', file = '', columns = [] } = {}) {
  const quote = (value) => JSON.stringify(value)
  const target = quote(file)
  const topic = name.trim() ? quote(name.trim()) : '[topic]'
  const columnNames = columns.map((c) => c.name.trim()).filter(Boolean)
  switch (action) {
    case 'createCanvas':
      return (
        'Use $soloslate-canvas to create a SoloSlate canvas about ' +
        topic +
        '. Save a JSON Canvas file in .soloslate/Canvases/. Connect relevant project files using file nodes, leave space between nodes and run soloslate check.'
      )
    case 'createBoard':
      return (
        'Use $soloslate-kanban to create a SoloSlate Markdown board for ' +
        topic +
        ' in .soloslate/Boards/. ' +
        (columnNames.length ? 'Set the column order to ' + columnNames.map(quote).join(', ') + '. ' : '') +
        (file ? 'Include ' + target + '. ' : '') +
        'Link existing documents by relative path. Keep existing boards intact. Run soloslate check.'
      )
    case 'canvas':
      return (
        'Use $soloslate-canvas to update ' +
        target +
        ' in place. Preserve unrelated nodes, positions and links. Run soloslate check. Please [describe the diagram change].'
      )
    case 'board':
      return (
        'Use $soloslate-kanban to update ' +
        target +
        ' in place. Preserve existing file references, labels and unrelated card order. Run soloslate check. Please [describe the board change].'
      )
    case 'doc':
      return (
        'Use $soloslate-docs to read ' +
        target +
        ' in this project. Discuss [question or idea] with me before editing anything.'
      )
    case 'idea':
      return (
        'Use $soloslate to review my idea in ' +
        target +
        '. ' +
        reviewTitle +
        ' Find related plans and ask me the open questions. After we agree, turn the note into a plan or link an existing one. Stop before implementation.'
      )
    case 'inbox':
      return (
        'Use $soloslate to review pending ideas in this project. ' +
        reviewTitle +
        ' Discuss unclear items with me, reuse existing plans and wait for my agreement before any other edits.'
      )
    case 'discover':
      return 'Use $soloslate-docs to locate [document or topic] in the current project. Check how it appears in SoloSlate and explain missing or excluded files. Keep the original files in place.'
    case 'preview':
      return 'Open SoloSlate for the current project beside our conversation if your environment supports it. Reuse the matching local workspace, or run soloslate --no-open and open its printed loopback URL. If you cannot display the page here, give me the URL.'
    default:
      return 'Use $soloslate to review this project’s roadmap and plans. Curate a board using existing documents, preserve manual ordering and ask about uncertain priorities. Run soloslate check.'
  }
}

export function Prompt({ action, alternative = false, ...context }) {
  const text = buildPrompt(action, context)
  const [copied, setCopied] = useState(''),
    [manual, setManual] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(text)
      setManual(false)
    } catch {
      setManual(true)
    }
  }
  return (
    <div className="handoff">
      {alternative && <div className="divider">or</div>}
      <div className="row wrap">
        <strong>
          {alternative ? 'Ask your agent to ' + actions[action].toLowerCase() : 'Prompt for your agent'}
        </strong>
        <div className="copy-actions">
          <button type="button" onClick={copy}>
            {copied === text ? (
              <>
                <Check />
                Copied
              </>
            ) : (
              <>
                <Copy />
                Copy prompt
              </>
            )}
          </button>
          <OpenInApp text={text} />
        </div>
      </div>
      <small>
        Use the arrow to open a draft in an app.{' '}
        {text.includes('[') ? 'Replace the bracketed text before sending.' : 'Nothing is sent automatically.'}
      </small>
      {manual ? (
        <textarea
          aria-label="Select and copy this prompt"
          rows={5}
          value={text}
          readOnly
          autoFocus
          onFocus={(e) => e.target.select()}
        />
      ) : alternative ? (
        <details>
          <summary>Preview prompt</summary>
          <p className="quote">{text}</p>
        </details>
      ) : (
        <p className="quote">{text}</p>
      )}
    </div>
  )
}

export function AskAgent({ action, file }) {
  const { setModal } = useProject()
  return (
    <button
      type="button"
      onClick={() =>
        setModal(
          <Dialog title="Agent handoff">
            <Prompt action={action} file={file} />
          </Dialog>,
        )
      }
    >
      <Bot />
      Agent prompt
    </button>
  )
}
