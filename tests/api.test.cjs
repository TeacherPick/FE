// Run with node --test tests/api.test.cjs (Node.js 20+).
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function client(fetch) {
  const storage = new Map();
  const ctx = vm.createContext({
    fetch,
    URL,
    URLSearchParams,
    FormData,
    AbortSignal,
    location: { href: "http://localhost:5173/" },
    document: { querySelector: () => ({ content: "/api/v1" }) },
    sessionStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  });
  for (const name of ["api", "feedback", "catalog"]) {
    const file = path.join(__dirname, "../static", name + ".js");
    vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  }
  return ctx;
}

test("인증이 만료되면 세션을 지우고 해당 로그인 화면으로 이동한다", async () => {
  for (const admin of [false, true]) {
    const api = client(async (_, init) => {
      assert.equal(init.headers.Authorization, "Bearer expired");
      return Response.json(
        { error: { message: "세션 만료" } },
        { status: 401 },
      );
    });
    let target;
    api.clearLogin = () => api.setSession(null);
    api.go = (page) => {
      target = page;
    };
    api.setSession({ token: "expired", admin });
    await assert.rejects(
      api.request(admin ? "/admin/auth/me" : "/auth/me"),
      /세션 만료/,
    );
    assert.equal(vm.runInContext("session", api), null);
    assert.equal(target, admin ? "admin-login" : "login");
  }
});

test("로그아웃 후 늦게 도착한 응답을 이전 계정에 반영하지 않는다", async () => {
  let finish;
  const api = client(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  api.setSession({ token: "old" });
  const pending = api.request("/auth/me");
  api.setSession(null);
  finish(Response.json({ name: "old" }));
  await assert.rejects(pending, /로그인 상태가 변경/);
});

test("리뷰 저장 후 댓글이 실패하면 댓글만 재시도한다", async () => {
  const calls = [];
  const api = client(async (url, init) => {
    calls.push([new URL(url).pathname, JSON.parse(init.body)]);
    if (calls.length === 2)
      return Response.json({ error: { message: "오류" } }, { status: 503 });
    return Response.json({ id: calls.length });
  });
  Object.assign(api, {
    commentRating: 4,
    postPath: () => "/posts/7",
    render: () => {},
  });
  const form = { dataset: {}, querySelector: () => ({}) };
  const send = () => api.submitFeedback(form, "comment", () => "후기");
  await assert.rejects(send(), /댓글만 다시/);
  await send();
  assert.deepEqual(calls, [
    ["/api/v1/posts/7/reviews", { body: "후기", rating: 4 }],
    ["/api/v1/posts/7/comments", { body: "후기" }],
    ["/api/v1/posts/7/comments", { body: "후기" }],
  ]);
});

test("강사 검색어와 세부 조건을 같은 요청에 반영한다", async () => {
  const api = client(async (url) => {
    const { pathname, searchParams } = new URL(url);
    assert.equal(pathname, "/api/v1/instructors");
    assert.equal(searchParams.get("q"), "코딩");
    assert.equal(searchParams.get("kind"), "personal");
    assert.equal(searchParams.get("max_distance"), "10");
    assert.equal(searchParams.has("max_price"), false);
    return Response.json({ items: [], total: 0 });
  });
  api.sessionStorage.setItem(
    "teacherpick-proto-v4:catalog-mode",
    "instructors",
  );
  api.$ = (id) => ({
    value:
      {
        "teacher-search": " 코딩 ",
        "teacher-kind": "personal",
        "teacher-distance": "10",
        "teacher-price": "0",
      }[id] || "",
  });
  api.render = () => api.loadCatalog("community");
  const data = await api.applySearch("teacher");
  assert.equal(data.instructors.length, 0);
});

test("첨부파일은 허용된 형식으로 1바이트부터 5MB까지 받는다", () => {
  const { checkFile } = client();
  const limit = 5 * 1024 * 1024;
  for (const name of ["자료.PDF", "사진.jpg", "수업.jpeg", "그림.png"]) {
    checkFile({ name, size: 1 });
    checkFile({ name, size: limit });
    assert.throws(() => checkFile({ name, size: 0 }), /5MB/);
    assert.throws(() => checkFile({ name, size: limit + 1 }), /5MB/);
  }
  assert.throws(() => checkFile({ name: "자료.pdf.zip", size: 1 }), /PDF/);
});

test("다운로드는 파일 내용을 보존하고 오류 응답은 메시지로 전달한다", async () => {
  const bytes = new Uint8Array([0, 255, 128, 10]);
  const api = client(async (url) =>
    url.endsWith("/1")
      ? new Response(bytes)
      : Response.json({ error: { message: "파일 없음" } }, { status: 404 }),
  );
  const file = await api.request("/files/1", "GET", undefined, true);
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), bytes);
  await assert.rejects(api.request("/files/2", "GET", undefined, true), /파일 없음/);
});

test("목록을 끝까지 조회할 때 정렬 조건을 유지하고 마지막 페이지에서 멈춘다", async () => {
  const requests = [];
  const api = client(async (url) => {
    const params = new URL(url).searchParams;
    requests.push([params.get("page"), params.get("sort")]);
    const items = requests.length === 1
      ? Array.from({ length: 100 }, (_, i) => i + 1)
      : [101];
    return Response.json({ items, total: 101 });
  });
  const rows = await api.pages("/me/reviews", { sort: "latest" });
  assert.equal(rows.length, 101);
  assert.equal(rows.at(-1), 101);
  assert.deepEqual(requests, [["1", "latest"], ["2", "latest"]]);
});
