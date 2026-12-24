const sessionRead = (key, fallback = null) => {
  try {
    return JSON.parse(sessionStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const sessionWrite = (key, value) =>
  sessionStorage.setItem(key, JSON.stringify(value));
const apiRoot = new URL(
  document.querySelector('meta[name="api-base"]').content,
  location.href,
);
const authKey = "teacherpick:session:" + apiRoot.href;
let session = sessionRead(authKey);
function setSession(value) {
  session = value;
  if (value) sessionWrite(authKey, value);
  else sessionStorage.removeItem(authKey);
}
async function request(path, method = "GET", data, download = false) {
  const headers = {},
    active = session;
  if (active) headers.Authorization = "Bearer " + active.token;
  let body = data;
  if (data !== undefined && !(data instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(data);
  }
  let response;
  try {
    response = await fetch(apiRoot.href + path, {
      method,
      body,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw Error("서버에 연결할 수 없습니다. 연결 상태를 확인해 주세요.");
  }
  if (active !== session) throw Error("로그인 상태가 변경되었습니다.");
  if (response.status === 204) return;
  const binary = response.ok && download;
  const json = binary
    ? await response.blob()
    : await response.json().catch(() => null);
  if (active !== session) throw Error("로그인 상태가 변경되었습니다.");
  if (binary) return json;
  if (!response.ok) {
    if (response.status === 401 && active && !path.endsWith("/login")) {
      clearLogin();
      go(active.admin ? "admin-login" : "login");
    }
    const issue = json?.error?.issues?.[0]?.location?.at(-1);
    const labels = {
      phone: "휴대전화",
      username: "아이디",
      password: "비밀번호",
      email: "이메일",
      scale: "정원",
      price: "수강료",
      audience: "대상",
      body: "내용",
      code: "인증번호",
    };
    throw Error(
      (json?.error?.message ||
        "요청을 처리하지 못했습니다. (" + response.status + ")") +
        (labels[issue] ? " (" + labels[issue] + ")" : ""),
    );
  }
  if (!json) throw Error("API 응답을 확인할 수 없습니다.");
  return json;
}
async function pages(path, query = {}, pick = (x) => x) {
  const params = new URLSearchParams({ size: 100 });
  for (const [key, v] of Object.entries(query)) if (v) params.set(key, v);
  const rows = [];
  for (let page = 1; ; page++) {
    params.set("page", page);
    const result = pick(await request(path + "?" + params));
    rows.push(...result.items);
    if (!result.items.length || rows.length >= result.total) return rows;
  }
}
function checkFile(f) {
  if (!/\.(png|jpe?g|pdf)$/i.test(f.name) || f.size > 5242880 || !f.size)
    throw Error("5MB 이하의 PNG, JPG, PDF 파일을 선택해 주세요.");
}
async function downloadFile(path, name) {
  const url = URL.createObjectURL(await request(path, "GET", undefined, true));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const dateLabel = (s) =>
  new Date(/Z$|[+-]\d\d:\d\d$/.test(s) ? s : s + "Z").toLocaleString("ko-KR");
const accountRow = (x) => ({
  ...x,
  school: x.organization,
  createdAt: x.created_at,
});
const instructorRow = (x) => ({
  ...x,
  school: x.organization,
  subject: x.specialty,
  instructorType: x.kind,
  distanceKm: x.distance_km,
  about: x.bio || x.experience,
});
const postRow = (x) => ({
  ...x,
  owner: x.author.id,
  author: x.author.name,
  subject: x.category,
  description: x.body ?? x.description,
  school: x.instructor_organization,
  instructorType: x.instructor_kind,
  distanceKm: x.distance_km,
  schedule: x.availability,
  comments: x.comment_count,
  date: dateLabel(x.created_at),
  createdAt: Date.parse(x.created_at),
});
const reviewRow = (x) => ({
  ...x,
  programId: x.post_id,
  program: x.post_title,
  authorId: x.author.id,
  author: x.author.name,
  text: x.body,
  date: dateLabel(x.created_at),
  timestamp: Date.parse(x.created_at),
});
function commentRow(x) {
  return {
    ...x,
    authorId: x.author?.id,
    author: x.author?.name || "삭제된 댓글",
    time: dateLabel(x.created_at),
    replies: x.replies.map(commentRow),
  };
}
function report(error) {
  toast(error.message);
  if ($("signup-error")) $("signup-error").textContent = error.message;
}
async function guard(task, el) {
  if (el?.dataset.busy) return;
  if (el) el.dataset.busy = "1";
  try {
    await task();
  } catch (error) {
    report(error);
  } finally {
    if (el) delete el.dataset.busy;
  }
}
