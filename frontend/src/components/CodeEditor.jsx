import React, { useEffect, useState } from "react"
import Editor from "@monaco-editor/react"

const CodeEditor = ({ socket }) => {
  const [code, setCode] = useState("console.log('Hello World!');")

  useEffect(() => {
    // receive remote changes
    socket.on("codeChange", (newCode) => {
      setCode(newCode)
    })

    return () => {
      socket.off("codeChange")
    }
  }, [socket])

  const handleChange = (value) => {
    setCode(value)
    socket.emit("codeChange", value)
  }

  return (
    <div style={{ height: "100vh" }}>
      <Editor
        height="100%"
        theme="vs-dark"
        defaultLanguage="javascript"
        value={code}
        onChange={handleChange}
      />
    </div>
  )
}

export default CodeEditor
