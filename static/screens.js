let generation = 0,
  roomId = null,
  recovery = null,
  reaction = null,
  unreadTotal = 0;
function showFailure(e, retry) {
  $("app").innerHTML =
    '<main class="page-shell"><section class="empty-state"><p>' +
    esc(e.message) +
    '</p><button class="primary-button">다시 시도</button> <a href="#/home">홈으로</a></section></main>';
  $("app").querySelector("button").onclick = retry;
}
async function loadScreen(page) {
  if (admin) return loadAdmin(page);
  if (!user) return {};
  if (page === "reviews") {
    const [mine, posts] = await Promise.all([
      pages("/me/reviews", { sort: reviewSort }),
      pages("/posts"),
    ]);
    return { reviews: mine.map(reviewRow), programs: posts.map(postRow) };
  }
  if (page === "messages") return loadRooms();
  return loadCatalog(page);
}
let catalogTotal = 0;
async function render() {
  const seq = ++generation,
    page = route();
  if (page !== "messages") disconnect();
  if (window.lastPage !== page) {
    $("form-modal").close();
    $("form-modal").replaceChildren();
    $("confirm-modal").close();
    confirmAction = null;
  }
  if (page !== "reset-password") recovery = null;
  if (page !== "program-detail") commentRating = 0;
  if (page !== "program") editingProgram = null;
  if (admin && !page.startsWith("admin-")) return go("admin-accounts");
  if (window.lastPage !== page)
    $("app").innerHTML =
      '<main class="page-shell" role="status">불러오는 중…</main>';
  try {
    const data = await loadScreen(page);
    if (seq !== generation || page !== route()) return;
    if (data.people) people = data.people;
    if (data.programs) programs = data.programs;
    if (data.reviews) reviews = data.reviews;
    if (data.instructors) instructors = data.instructors;
    if (data.comments) comments = data.comments;
    if (data.reaction) reaction = data.reaction;
    if (data.auditLogs) auditLogs = data.auditLogs;
    if (data.page) {
      currentPage = data.page;
      catalogTotal = data.total;
    }
    if (data.rooms) {
      conversations = data.rooms;
      selectedConversation = data.index;
      roomId = conversations[selectedConversation]?.id ?? null;
    }
    draw();
    if (user) {
      if (page === "messages" && roomId) connectRoom();
      else
        request("/dm/unread")
          .then(({ total }) => {
            if (seq !== generation) return;
            updateUnread(total);
          })
          .catch(report);
    }
  } catch (e) {
    if (seq === generation) showFailure(e, render);
  }
}
