// server.js
import express from "express";
import http from "http";
import { Server } from "socket.io";
import fetch from "node-fetch"; // npm install node-fetch

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

// Store code + users
const users = new Map();
let currentCode = "// Welcome to Realtime VS Code Clone!\n";

function randomColor() {
  const hue = Math.floor(Math.random() * 360);
  return `hsl(${hue} 70% 50%)`;
}

io.on("connection", (socket) => {
  console.log("connect", socket.id);

  const userMeta = {
    id: socket.id,
    name: `User-${socket.id.slice(0, 5)}`,
    color: randomColor(),
  };
  users.set(socket.id, userMeta);

  // Send init info only to this client
  socket.emit("init", {
    you: userMeta,
    others: Array.from(users.values()).filter((u) => u.id !== socket.id),
    code: currentCode,
  });

  // Notify others about this new user
  socket.broadcast.emit("userJoined", userMeta);

  // --- CURSOR HANDLING ---
  socket.on("cursorMove", (payload) => {
    socket.broadcast.emit("cursorMove", { ...payload, id: socket.id });
  });

  // --- CODE HANDLING ---
  socket.on("codeChange", (newCode) => {
    currentCode = newCode;
    socket.broadcast.emit("codeChange", newCode); // ✅ don’t send back to sender
  });

  // --- ✅ SCROLL HANDLING ---
  socket.on("editorScroll", (data) => {
    socket.broadcast.emit("editorScroll", { ...data, id: socket.id });
  });

  // --- ✅ SELECTION / HIGHLIGHT HANDLING ---
  socket.on("selectionChange", (data) => {
    socket.broadcast.emit("selectionChange", { ...data, id: socket.id });
  });

  // --- RUN CODE using Judge0 ---
  socket.on("runCode", async ({ code, languageId }) => {
    try {
      // fallback to JavaScript (Node.js 18) if no langId given
      const lang = languageId || 63;

      const response = await fetch(
        "https://judge0-ce.p.rapidapi.com/submissions?base64_encoded=false&wait=true",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-RapidAPI-Host": "judge0-ce.p.rapidapi.com",
            "X-RapidAPI-Key": "85f00616c3msh55ddd245b20f5a6p1ad610jsn12e47369a45f"
          },
          body: JSON.stringify({
            source_code: code,
            language_id: lang,
          }),
        }
      );

      const result = await response.json();

      let output = "";
      if (result.stdout) output += result.stdout;
      if (result.stderr) output += "\n⚠️ " + result.stderr;
      if (result.compile_output) output += "\n❌ " + result.compile_output;

      socket.emit("output", output.trim() || "⚠️ No output");
    } catch (err) {
      socket.emit("output", "❌ Error: " + err.message);
    }
  });

  socket.on("disconnect", () => {
    console.log("disconnect", socket.id);
    users.delete(socket.id);
    socket.broadcast.emit("userLeft", socket.id);
  });
});

app.get("/", (req, res) => {
  res.send("✅ Backend is running");
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
