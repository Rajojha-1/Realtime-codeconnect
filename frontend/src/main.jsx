import React, { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import io from "socket.io-client"
import App from "./App"
import "./styles.css"

// connect to backend (make sure port matches server.js)
// Auto-detect backend URL
const backendUrl = window.location.hostname.includes("localhost")
  ? "http://localhost:3000"
  : window.location.origin;

const socket = io(backendUrl, {
  transports: ["websocket"],
});

const Root = () => {
  const [you, setYou] = useState(null)
  const [others, setOthers] = useState([])

  useEffect(() => {
    // listen for init event (sent from backend on connection)
    socket.on("init", ({ you, others }) => {
      setYou(you)
      setOthers(others)
    })

    return () => {
      socket.off("init")
    }
  }, [])

  if (!you) {
    return <div className="loading">Loading users...</div>
  }

  return <App socket={socket} you={you} others={others} />
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
)
