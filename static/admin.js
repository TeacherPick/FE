async function loadAdmin(page) {
  if (page === "admin-accounts")
    return { people: (await pages("/admin/accounts")).map(accountRow) };
  if (page === "admin-posts")
    return { programs: (await pages("/admin/posts")).map(postRow) };
  if (page === "admin-logs")
    return {
      auditLogs: (await pages("/admin/activity-logs")).map((x) => ({
        at: dateLabel(x.created_at),
        text:
          "#" +
          x.actor_id +
          " · " +
          x.action +
          " · " +
          x.resource +
          " #" +
          x.resource_id,
      })),
    };
  return {};
}
async function accountDetail(index) {
  const id = adminAccountRows[index].id,
    path = "/admin/accounts/" + id;
  const [info, posts, thread] = await Promise.all([
    request(path),
    pages(path + "/posts"),
    pages(path + "/comments"),
  ]);
  if (
    !admin ||
    route() !== "admin-accounts" ||
    adminAccountRows[index]?.id !== id
  )
    return;
  adminAccountRows[index] = accountRow(info);
  showAccount(index);
  const list = document.createElement("div");
  list.style = "max-height:25vh;overflow:auto";
  list.innerHTML =
    "<h3>작성 글 · " +
    posts.length +
    "</h3>" +
    posts.map((p) => "<p>" + esc(p.title) + "</p>").join("") +
    "<h3>댓글 · " +
    thread.length +
    "</h3>" +
    thread.map((c) => "<p>" + esc(c.body) + "</p>").join("");
  $("form-modal").firstElementChild.append(list);
}
