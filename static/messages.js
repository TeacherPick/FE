function roomButtons() {
  return conversations
    .map(
      (x, i) =>
        `<button class="conversation-item ${i === selectedConversation ? "active" : ""}" data-conversation="${i}"><span class="instructor-avatar">${esc(x.name.slice(-1))}</span><span class="conversation-copy"><b>${esc(x.name)}</b><small>${esc(x.preview || "새 대화")}</small></span>${x.unread ? `<i class="unread-badge">${x.unread}</i>` : ""}</button>`,
    )
    .join("");
}
function threadContent(c) {
  return `${c.before ? '<button class="text-button" data-action="older">이전 메시지 보기</button>' : ""}${(c.messages || []).map((m) => `<div class="message-bubble ${m.from === "me" ? "outgoing" : ""}"><p>${esc(m.text)}</p>${m.file ? (m.fileId ? `<button type="button" class="file-attachment" data-action="open-message-file" data-file-id="${esc(m.fileId)}" data-file-name="${esc(m.file)}" aria-label="첨부 파일 열기: ${esc(m.file)}">📎 <span>${esc(m.file)}</span><b>열기</b></button>` : `<span class="file-attachment legacy-attachment" title="이전 메시지에는 파일 이름만 저장되어 있습니다">📎 ${esc(m.file)} <small>다시 첨부 필요</small></span>`) : ""}<small>${esc(m.time || "")}</small></div>`).join("")}`;
}
let socket, readyRoom, retryTimer, pendingMessage;
function messageRow(m) {
  return {
    id: m.id,
    from: m.sender_id === user.id ? "me" : "other",
    text: m.body,
    file: m.attachment?.filename,
    fileId: m.id,
    time: dateLabel(m.created_at),
  };
}
function roomRow(r) {
  return {
    id: r.id,
    name: r.counterpart.name || "탈퇴한 회원",
    subject: "",
    preview: r.last_message?.body || r.last_message?.attachment?.filename,
    unread: r.unread_count,
    messages: [],
  };
}
async function loadRooms() {
  const rooms = (await pages("/dm/rooms")).map(roomRow);
  const index = Math.max(
      0,
      rooms.findIndex((r) => r.id === roomId),
    ),
    room = rooms[index];
  if (room) {
    const data = await request("/dm/rooms/" + room.id + "/messages");
    room.messages = data.items.map(messageRow);
    room.before = data.next_before_id;
    room.unread = 0;
  }
  return { rooms, index };
}
function disconnect() {
  clearTimeout(retryTimer);
  readyRoom = null;
  if (socket) {
    socket.onclose = socket.onmessage = null;
    socket.close();
    socket = null;
  }
  if (pendingMessage) {
    pendingMessage.reject(Error("메시지 전송 상태를 확인해 주세요."));
    pendingMessage = null;
  }
}
function refreshThread(older = false) {
  const stream = document.querySelector(".message-stream");
  if (!stream) return;
  const height = stream.scrollHeight;
  const offset = stream.scrollTop;
  stream.innerHTML = threadContent(conversations[selectedConversation]);
  bind();
  stream.scrollTop = older
    ? offset + stream.scrollHeight - height
    : stream.scrollHeight;
}
async function earlier() {
  const room = conversations[selectedConversation];
  if (!room?.before) return;
  const data = await request(
    "/dm/rooms/" + room.id + "/messages?before_id=" + room.before,
  );
  if (room !== conversations[selectedConversation]) return;
  room.before = data.next_before_id;
  room.messages.unshift(...data.items.map(messageRow));
  refreshThread(true);
}
async function syncRooms() {
  const current = socket,
    rooms = await pages("/dm/rooms");
  if (current !== socket || route() !== "messages") return;
  const active = conversations[selectedConversation];
  if (!rooms.some((r) => r.id === roomId)) return render();
  conversations = rooms.map(roomRow);
  selectedConversation = conversations.findIndex((r) => r.id === roomId);
  conversations[selectedConversation] = Object.assign(active, {
    preview: conversations[selectedConversation].preview,
  });
  const template = document.createElement("template");
  template.innerHTML = roomButtons();
  const sidebar = document.querySelector(".message-list");
  if (!sidebar) return;
  sidebar.querySelectorAll(".conversation-item").forEach((x) => x.remove());
  sidebar.append(...template.content.querySelectorAll(".conversation-item"));
  bind();
  $("room-search").dispatchEvent(new Event("input"));
  updateUnread(conversations.reduce((n, c) => n + c.unread, 0));
}
function connectRoom() {
  disconnect();
  const id = roomId,
    url = new URL(apiRoot.href + "/dm/ws");
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  const ws = (socket = new WebSocket(url, ["instructor.dm.v1", session.token]));
  ws.onclose = () => {
    disconnect();
    if (route() === "messages" && user && roomId === id)
      retryTimer = setTimeout(
        () =>
          guard(async () => {
            await request("/auth/me");
            if (route() === "messages" && roomId === id) connectRoom();
          }),
        3000,
      );
  };
  ws.onmessage = (e) =>
    guard(async () => {
      const event = JSON.parse(e.data),
        room = conversations[selectedConversation];
      if (id !== roomId || !room) return;
      const append = (m) => {
        if (m.room_id === id && !room.messages.some((x) => x.id === m.id)) {
          room.messages.push(messageRow(m));
          room.messages.sort((a, b) => a.id - b.id);
          room.preview = room.messages.at(-1).text || room.messages.at(-1).file;
          const preview = document.querySelector(
            ".conversation-item.active small",
          );
          if (preview) preview.textContent = room.preview;
        }
      };
      switch (event.type) {
        case "ready":
          ws.send(JSON.stringify({ type: "room.enter", room_id: id }));
          break;
        case "room.entered": {
          readyRoom = id;
          updateUnread(conversations.reduce((n, c) => n + c.unread, 0));
          const data = await request("/dm/rooms/" + id + "/messages");
          if (socket !== ws) return;
          data.items.forEach(append);
          refreshThread();
          break;
        }
        case "message.created":
        case "message.ack":
          append(event.message);
          refreshThread();
          if (pendingMessage?.id === event.message.client_id) {
            pendingMessage.resolve();
            pendingMessage = null;
          }
          break;
        case "room.updated":
          await syncRooms();
          break;
        case "room.closed":
          roomId = null;
          await render();
          break;
        case "error":
          if (pendingMessage) {
            pendingMessage.reject(Error(event.message));
            pendingMessage = null;
          } else toast(event.message);
      }
    });
}
async function sendMessage(body, file) {
  const id = roomId,
    field = $("message-input"),
    fileInput = $("message-file");
  if (!body && !file) throw Error("메시지 또는 파일을 입력해 주세요.");
  if (body.length > 2000) throw Error("메시지는 2,000자까지 보낼 수 있습니다.");
  let attachment;
  if (file) {
    checkFile(file);
    const data_base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = () => reject(Error("파일을 읽지 못했습니다."));
      reader.readAsDataURL(file);
    });
    attachment = { filename: file.name, data_base64 };
  }
  if (!id || id !== readyRoom || socket?.readyState !== 1 || pendingMessage)
    throw Error("대화방에 연결 중입니다. 잠시 후 다시 시도해 주세요.");
  const client_id = crypto.randomUUID();
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (pendingMessage?.id === client_id) {
        pendingMessage = null;
        reject(Error("전송 결과를 확인해 주세요."));
      }
    }, 15000);
    pendingMessage = {
      id: client_id,
      resolve: () => {
        clearTimeout(timer);
        resolve();
      },
      reject: (e) => {
        clearTimeout(timer);
        reject(e);
      },
    };
    socket.send(
      JSON.stringify({
        type: "message.send",
        room_id: id,
        client_id,
        body: body || null,
        attachment,
      }),
    );
  });
  if (field.value.trim() === body) field.value = "";
  if (fileInput.files[0] === file) {
    fileInput.value = "";
    $("message-file-preview")?.classList.add("hidden");
  }
}

function updateUnread(total) {
  unreadTotal = total;
  const badge = $("unread-count");
  if (badge) badge.textContent = total || "";
  const link = document.querySelector('.main-nav a[href="#/messages"]');
  if (link) {
    link.querySelector(".unread-dot")?.remove();
    if (total)
      link.insertAdjacentHTML("beforeend", '<i class="unread-dot"></i>');
  }
}
