// src/Root.jsx
import React, { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import io from "socket.io-client"
import App from "./App"
import "./styles.css"

// connect to backend
const socket = io("http://10.21.131.6:3000", {
  transports: ["websocket"], // force websocket, avoids polling issues
})
const Root = () => {
  const [you, setYou] = useState(null)
  const [others, setOthers] = useState([])
  const [code, setCode] = useState("")

  useEffect(() => {
    socket.on("init", ({ you, others, code }) => {
      setYou(you)
      setOthers(others)
      setCode(code) // initial code from server
    })

    return () => socket.off("init")
  }, [])

  if (!you) {
    return <div className="loading">Loading users...</div>
  }

  return <App socket={socket} you={you} others={others} initialCode={code} />
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
)
