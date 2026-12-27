async function loadCatalog(page) {
  const get = (k) => sessionStorage.getItem("teacherpick-proto-v4:" + k);
  if (page === "community") {
    const teacher = get("catalog-mode") === "instructors",
      prefix = teacher ? "teacher-" : "program-";
    const params = {
      q: get(teacher ? "search" : "program-query"),
      category: get(prefix + "category"),
      max_distance: Number(get(prefix + "distance")),
      max_price: Number(get(prefix + "price")),
    };
    if (teacher)
      return {
        instructors: (
          await pages("/instructors", { ...params, kind: get("teacher-kind") })
        ).map(instructorRow),
      };
    const query = new URLSearchParams({
      sort: currentSort,
      page: currentPage,
      size: 8,
    });
    for (const [k, v] of Object.entries(params)) if (v) query.set(k, v);
    let result = await request("/posts?" + query);
    if (currentPage > 1 && !result.items.length) {
      query.set("page", 1);
      result = await request("/posts?" + query);
    }
    return {
      programs: result.items.map(postRow),
      total: result.total,
      page: result.page,
    };
  }
  if (page === "program-detail") {
    const id = Number(
        sessionRead("teacherpick-proto-v4:selected-post", selectedPost),
      ),
      path = "/posts/" + id;
    if (!id) return { programs: [] };
    const [post, thread, ratings, votes] = await Promise.all([
      request(path),
      request(path + "/comments"),
      pages(path + "/reviews"),
      request(path + "/reaction"),
    ]);
    return {
      programs: [postRow(post)],
      comments: { [id]: thread.items.map(commentRow) },
      reviews: ratings.map(reviewRow),
      reaction: votes,
      instructors: [],
    };
  }
  if (page === "instructor-profile") {
    const id = Number(
        sessionRead(
          "teacherpick-proto-v4:selected-instructor",
          selectedInstructor,
        ),
      ),
      path = "/instructors/" + id;
    if (!id) return { instructors: [] };
    const [info, ratings] = await Promise.all([
      request(path + "?size=100"),
      pages(path + "/reviews"),
    ]);
    const posts =
      info.programs.total > 100
        ? await pages(path, {}, (r) => r.programs)
        : info.programs.items;
    return {
      instructors: [instructorRow(info)],
      programs: posts.map(postRow),
      reviews: ratings.map(reviewRow),
    };
  }
  if (page === "programs")
    return { programs: (await pages("/me/posts")).map(postRow) };
  if (page === "program" && editingProgram)
    return { programs: [postRow(await request("/posts/" + editingProgram))] };
  return {};
}
async function saveProgram(val) {
  const files = Array.from($("program-file").files);
  files.forEach(checkFile);
  const data = {
    title: val("program-title"),
    category: val("program-category"),
    body: val("program-description"),
    skills: val("program-skills") || null,
    audience: val("program-audience"),
    scale: val("program-scale"),
    availability: val("program-schedule") || null,
    price: val("program-price") === "" ? null : Number(val("program-price")),
    distance_km:
      val("program-distance") === "" ? null : Number(val("program-distance")),
  };
  if (editingProgram)
    data.remove_attachment_ids = Array.from(
      document.querySelectorAll("[data-remove-file]:checked"),
      (el) => Number(el.dataset.removeFile),
    );
  if (
    files.length +
      document.querySelectorAll("[data-remove-file]:not(:checked)").length >
    5
  )
    throw Error("첨부파일은 최대 5개입니다.");
  const form = new FormData();
  form.append("data", JSON.stringify(data));
  files.forEach((f) => form.append("files", f));
  const saved = await request(
    "/posts" + (editingProgram ? "/" + editingProgram : ""),
    editingProgram ? "PATCH" : "POST",
    files.length ? form : data,
  );
  editingProgram = null;
  sessionWrite("teacherpick-proto-v4:selected-post", saved.id);
  go("program-detail");
}

function applySearch(prefix) {
  const teacher = prefix === "teacher";
  const query = $(prefix + "-search").value.trim();
  sessionStorage.setItem(
    "teacherpick-proto-v4:" + (teacher ? "search" : "program-query"),
    query,
  );
  for (const field of [
    "category",
    "distance",
    "price",
    ...(teacher ? ["kind"] : []),
  ]) {
    const id = prefix + "-" + field;
    sessionStorage.setItem("teacherpick-proto-v4:" + id, $(id).value);
  }
  currentPage = 1;
  return render();
}
