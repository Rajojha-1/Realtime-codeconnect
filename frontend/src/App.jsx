// App.jsx
import React, { useEffect, useRef, useState } from "react"
import Editor from "@monaco-editor/react"
import Cursor from "./components/Cursor"
import io from "socket.io-client"

// Judge0 language options
const LANGUAGES = [
  { id: 63, name: "JavaScript (Node.js)", monaco: "javascript" },
  { id: 71, name: "Python 3", monaco: "python" },
  { id: 54, name: "C++ (GCC 9.2)", monaco: "cpp" },
  { id: 50, name: "C (GCC 9.2)", monaco: "c" },
  { id: 62, name: "Java (OpenJDK 13)", monaco: "java" },
  { id: 68, name: "PHP", monaco: "php" },
  { id: 74, name: "TypeScript", monaco: "typescript" },
  { id: 72, name: "Ruby 3.0", monaco: "ruby" },
  { id: -1, name: "HTML (Browser Preview)", monaco: "html" },
]

const App = ({ socket, you, others: initialOthers, initialCode }) => {
  const [others, setOthers] = useState({})
  const [code, setCode] = useState(initialCode || "// Start coding...\n")
  const [output, setOutput] = useState("")
  const [languageId, setLanguageId] = useState(63)
  const editorRef = useRef(null)
  const socketRef = useRef(socket)
  const iframeRef = useRef(null)

  // --- setup socket listeners ---
  useEffect(() => {
    const map = {}
    if (initialOthers) {
      initialOthers.forEach((o) => {
        map[o.id] = { ...o, x: -1000, y: -1000 }
      })
      setOthers(map)
    }

    if (!socketRef.current) return
    const s = socketRef.current

    const handleJoin = (meta) => {
      setOthers((prev) => ({
        ...prev,
        [meta.id]: { ...meta, x: -1000, y: -1000 },
      }))
    }

    const handleMove = ({ id, x, y }) => {
      if (id === you?.id) return // ✅ ignore self
      setOthers((prev) => {
        if (!prev[id]) return prev
        return { ...prev, [id]: { ...prev[id], x, y } }
      })
    }

    const handleLeave = (id) => {
      setOthers((prev) => {
        const copy = { ...prev }
        delete copy[id]
        return copy
      })
    }

    const handleCode = ({ code: newCode, id }) => {
      if (id === you?.id) return // ✅ ignore self
      setCode(newCode)
    }

    const handleOutput = (data) => {
      setOutput(data)
    }

    const handleScroll = ({ scrollTop, scrollLeft, id }) => {
      if (id === you?.id) return // ✅ ignore self
      if (editorRef.current) {
        ignoreNextScroll.current = true
        editorRef.current.setScrollTop(scrollTop)
        editorRef.current.setScrollLeft(scrollLeft)
      }
    }

    const handleSelection = ({ selections, id }) => {
      if (id === you?.id) return // ✅ ignore self
      if (editorRef.current && selections) {
        // ✅ prevent re-applying same selection (fix "seizures")
        const current = editorRef.current.getSelections()
        const same =
          JSON.stringify(current) === JSON.stringify(selections)
        if (!same) {
          editorRef.current.setSelections(selections)
        }
      }
    }

    s.on("userJoined", handleJoin)
    s.on("cursorMove", handleMove)
    s.on("userLeft", handleLeave)
    s.on("codeChange", handleCode)
    s.on("output", handleOutput)
    s.on("editorScroll", handleScroll)
    s.on("selectionChange", handleSelection)

    return () => {
      s.off("userJoined", handleJoin)
      s.off("cursorMove", handleMove)
      s.off("userLeft", handleLeave)
      s.off("codeChange", handleCode)
      s.off("output", handleOutput)
      s.off("editorScroll", handleScroll)
      s.off("selectionChange", handleSelection)
    }
  }, [initialOthers, you])

  // --- emit mouse moves ---
  useEffect(() => {
    if (!socketRef.current) return
    const s = socketRef.current
    let last = 0
    const fn = (e) => {
      const now = Date.now()
      if (now - last < 50) return
      last = now
      s.emit("cursorMove", { x: e.clientX, y: e.clientY, ts: now })
    }
    window.addEventListener("mousemove", fn)
    return () => window.removeEventListener("mousemove", fn)
  }, [])

  // --- editor sync ---
  const handleEditorChange = (value) => {
    setCode(value)
    socketRef.current.emit("codeChange", { code: value, id: you?.id }) // ✅ send id
  }

  // --- scroll sync ---
  const ignoreNextScroll = useRef(false)

  const handleEditorDidMount = (editor) => {
    editorRef.current = editor

    // ✅ scroll sync
    editor.onDidScrollChange((e) => {
      if (ignoreNextScroll.current) {
        ignoreNextScroll.current = false
        return
      }
      socketRef.current.emit("editorScroll", {
        scrollTop: e.scrollTop,
        scrollLeft: e.scrollLeft,
        id: you?.id,
      })
    })

    // ✅ throttle selection sync
    let lastSelectionEmit = 0
    editor.onDidChangeCursorSelection(() => {
      const now = Date.now()
      if (now - lastSelectionEmit < 100) return // throttle 100ms
      lastSelectionEmit = now

      if (socketRef.current) {
        const selections = editor.getSelections()
        socketRef.current.emit("selectionChange", { selections, id: you?.id })
      }
    })
  }

  const monacoLanguage =
    LANGUAGES.find((l) => l.id === languageId)?.monaco || "javascript"

  // --- run code ---
  const runCode = () => {
    if (languageId === -1) {
      if (iframeRef.current) {
        iframeRef.current.srcdoc = code
      }
      setOutput("✅ Rendered in preview below")
    } else {
      setOutput("(running...)")
      socketRef.current.emit("runCode", { code, languageId })
    }
  }

  return (
    <div className="app-root">
      <div className="topbar">Realtime VS Code Clone</div>

      {you && (
        <div className="you-meta">
          You: <strong>{you.name}</strong>
        </div>
      )}

      {/* Controls */}
      <div
        className="controls mt-2"
        style={{ display: "flex", gap: 8, alignItems: "center" }}
      >
        <label>
          Language:&nbsp;
          <select
            value={languageId}
            onChange={(e) => setLanguageId(Number(e.target.value))}
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>

        <button
          onClick={runCode}
          className="p-2 bg-green-600 text-white rounded hover:bg-green-700"
        >
          ▶ Run
        </button>
      </div>

      {/* Editor */}
      <div className="editor-container">
        <Editor
          height="60vh"
          theme="vs-dark"
          language={monacoLanguage}
          value={code}
          onChange={handleEditorChange}
          onMount={handleEditorDidMount}
        />
      </div>

      {/* Console or Preview */}
      {languageId === -1 ? (
        <div className="preview mt-4 border rounded h-[70vh]">
          <iframe
            ref={iframeRef}
            title="Live Preview"
            className="w-full h-[70vh] border rounded"
            sandbox="allow-scripts allow-same-origin"
          />
        </div>
      ) : (
        <div className="console mt-4 p-2 bg-black text-green-400 font-mono rounded">
          <strong>Console:</strong>
          <pre>{output}</pre>
        </div>
      )}

      {/* Floating cursors */}
      {Object.values(others).map((o) => (
        <Cursor key={o.id} x={o.x} y={o.y} name={o.name} color={o.color} />
      ))}
    </div>
  )
}

export default App
