
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const WebSocket = require("ws");

const PORT = process.env.PORT || 3000;
const publicFolder = path.join(__dirname, "public");
const users = new Map();

const server = http.createServer((req, res) => {
  const filePath = path.join(publicFolder, "index.html");

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Page not found");
      return;
    }

    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8"
    });

    res.end(data);
  });
});

const wss = new WebSocket.Server({ server });

function broadcastUsers() {
  const onlineUsers = [...users.values()].map(user => ({
    id: user.id,
    name: user.name
  }));

  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify({
        type: "users",
        users: onlineUsers
      }));
    }
  });
}

wss.on("connection", socket => {
  socket.on("message", message => {
    try {
      const data = JSON.parse(message.toString());

      if (data.type === "join") {
        const name = String(data.name || "").trim().slice(0, 20);

        if (!name || users.has(socket)) return;

        users.set(socket, {
          id: crypto.randomUUID(),
          name
        });

        broadcastUsers();
        return;
      }

      const allowedTypes = [
        "offer",
        "answer",
        "ice",
        "hangup"
      ];

      if (!allowedTypes.includes(data.type)) return;

      const sender = users.get(socket);
      if (!sender || typeof data.target !== "string") return;

      for (const [client, user] of users) {
        if (
          user.id === data.target &&
          client.readyState === WebSocket.OPEN
        ) {
          client.send(JSON.stringify({
            type: data.type,
            from: sender.id,
            fromName: sender.name,
            payload: data.payload || null
          }));
          break;
        }
      }

    } catch (error) {
      console.log("Invalid message received");
    }
  });

  socket.on("close", () => {
    users.delete(socket);
    broadcastUsers();
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Iliya Call is running!");
  console.log(`Iliya Call running on port ${PORT}`);
});
