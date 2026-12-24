const postPath = () => "/posts/" + selectedPost;
async function removeResource(path) {
  await request(path, "DELETE");
  $("form-modal").close();
  if (path === "/dm/rooms/" + roomId) {
    disconnect();
    roomId = null;
  }
  if (path === postPath() && route() === "program-detail") go("community");
  else await render();
}
function bindRemote() {
  const deletes = {
    "delete-comment": (id) => postPath() + "/comments/" + id,
    "delete-reply": (id) => postPath() + "/comments/" + id,
    "delete-program": (id) => "/posts/" + id,
    "delete-review": (i) =>
      "/posts/" + reviews[i].programId + "/reviews/" + reviews[i].id,
    "admin-delete-post": (id) => "/admin/posts/" + id,
    "delete-account": (i) => "/admin/accounts/" + adminAccountRows[i].id,
  };
  for (const [attr, resolve] of Object.entries(deletes))
    document.querySelectorAll("[data-" + attr + "]").forEach((el) =>
      once(el, "click", () => {
        const path = resolve(el.getAttribute("data-" + attr));
        confirm(
          "삭제할까요?",
          attr === "delete-account"
            ? "회원 계정과 프로필을 삭제합니다."
            : "삭제한 내용은 복구할 수 없습니다.",
          "삭제",
          () => removeResource(path),
        );
      }),
    );
  once($("room-search"), "input", (e) =>
    document
      .querySelectorAll(".conversation-item")
      .forEach(
        (row) =>
          (row.hidden = !row.textContent
            .toLowerCase()
            .includes(e.target.value.toLowerCase())),
      ),
  );
  document.querySelectorAll("[data-vote]").forEach((el) =>
    once(el, "click", () =>
      guard(async () => {
        const value = Number(el.dataset.vote);
        const result = await request(postPath() + "/reaction", "POST", {
          value: reaction.current === value ? 0 : value,
        });
        if (!el.isConnected) return;
        reaction = result;
        document.querySelectorAll("[data-vote]").forEach((btn) => {
          btn.setAttribute(
            "aria-pressed",
            String(Number(btn.dataset.vote) === result.current),
          );
          btn.querySelector("b").textContent =
            btn.dataset.vote === "1" ? result.likes : result.dislikes;
        });
      }, el),
    ),
  );
}
async function remoteAction(name, el) {
  switch (name) {
    case "logout":
    case "admin-logout": {
      const isAdmin = admin;
      return confirm(
        "로그아웃할까요?",
        "현재 계정에서 로그아웃합니다.",
        "로그아웃",
        async () => {
          await request((isAdmin ? "/admin" : "") + "/auth/logout", "POST");
          clearLogin();
          go(isAdmin ? "admin-login" : "home");
        },
      );
    }
    case "delete-program-post": {
      const path = postPath();
      return confirm(
        "프로그램을 삭제할까요?",
        "삭제한 프로그램은 복구할 수 없습니다.",
        "삭제",
        () => removeResource(path),
      );
    }
    case "leave-conversation": {
      const path = "/dm/rooms/" + roomId;
      return confirm(
        "대화방에서 나갈까요?",
        "대화 목록에서 이 방을 제거합니다.",
        "나가기",
        () => removeResource(path),
      );
    }
    case "contact-instructor": {
      const result = await request("/dm/rooms", "POST", {
        recipient_id: Number(
          sessionRead("teacherpick-proto-v4:selected-instructor"),
        ),
      });
      roomId = result.room_id;
      go("messages");
      break;
    }
    case "send-code": {
      const email = $("email-input");
      if (!email.reportValidity()) return;
      const data = await request("/auth/password-reset/request", "POST", {
        email: email.value.trim(),
      });
      if (email.isConnected) $("verify-state").textContent = data.message;
      break;
    }
    case "open-message-file":
      return downloadFile(
        "/dm/rooms/" +
          roomId +
          "/messages/" +
          el.dataset.fileId +
          "/attachment",
        el.dataset.fileName,
      );
    case "older":
      return earlier();
  }
}
async function remoteSubmit(form, kind, val) {
  switch (kind) {
    case "program":
      return saveProgram(val);
    case "message":
      return sendMessage(val("message-input"), $("message-file").files[0]);
    case "review":
    case "comment":
    case "edit-comment":
    case "reply":
      return submitFeedback(form, kind, val);
    default:
      return submitAccount(kind, val);
  }
}
