const $ = (id) => document.getElementById(id);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const img = (name) => `/static/assets/${name}.svg`;
let people = [],
  adminAccountRows = [],
  programs = [],
  reviews = [],
  conversations = [],
  instructors = [],
  comments = {},
  auditLogs = [],
  user = null,
  admin = false;
let selectedPost = 0,
  selectedInstructor = 0,
  selectedConversation = 0,
  currentPage = 1,
  currentSort = "latest",
  confirmAction = null,
  toastTimer;
let editingProgram = null,
  editingReview = null,
  reviewSort = "latest",
  signupStep = 1,
  commentRating = 0;
function route() {
  return (
    decodeURIComponent(location.hash.replace(/^#\/?/, "").split("?")[0]) ||
    (admin ? "admin-accounts" : "home")
  );
}
function go(page) {
  const next = `#/${page}`;
  if (location.hash === next) {
    render();
    return;
  }
  location.hash = next;
}
function postComments() {
  return comments[selectedPost] || (comments[selectedPost] = []);
}
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3800);
}
function confirm(title, body, label, action) {
  $("confirm-title").textContent = title;
  $("confirm-copy").textContent = body;
  $("confirm-yes").textContent = label;
  confirmAction = action;
  $("confirm-modal").showModal();
}
function logo() {
  return `<a class="brand" href="#/home"><span class="brand-mark"><img src="${img("sprout")}" alt=""></span><strong>티처픽</strong><small>배움과 사람을 잇다</small></a>`;
}
function footer() {
  return "";
}
function input(label, id, placeholder = "", type = "text", attrs = "") {
  return `<label class="field-label">${label}<input id="${id}" type="${type}" placeholder="${placeholder}" ${attrs}></label>`;
}
function authPage(kind) {
  const adminLogin = kind === "admin-login",
    signup = kind === "signup",
    passwordChange = kind === "password",
    forgot = kind === "forgot" || passwordChange;
  const title = signup
    ? "회원가입"
    : passwordChange
      ? "비밀번호 변경"
      : forgot
        ? "비밀번호 찾기"
        : kind === "reset-password"
          ? "새 비밀번호 설정"
          : adminLogin
            ? "관리자 로그인"
            : "로그인";
  const signupForm = `<form class="auth-form signup-wizard" data-form="signup" novalidate>
    <p class="form-intro">3단계 정보를 입력해 티처픽에 가입하세요.</p>
    <div class="signup-progress" aria-label="회원가입 단계"><span data-progress="1">01 기본 정보</span><i></i><span data-progress="2">02 계정 정보</span><i></i><span data-progress="3">03 프로필</span></div>
    <p class="signup-step-caption"><b id="signup-step-label">${signupStep} / 3 단계</b><span id="signup-step-hint">${signupStep === 1 ? "회원 유형과 기본 정보를 입력해 주세요." : signupStep === 2 ? "로그인에 사용할 아이디와 비밀번호를 설정하세요." : "프로필 정보를 확인하고 가입을 완료하세요."}</span></p>
    <section class="signup-step ${signupStep === 1 ? "" : "hidden"}" data-signup-step="1">
      <label class="field-label">회원 유형<select id="signup-role" required><option value="teacher">교사</option><option value="instructor">강사</option></select></label>
      ${input("이름", "name-input", "이름을 입력해 주세요", "text", 'required autocomplete="name"')}
      ${input("이메일", "email-input", "이메일 주소", "email", 'required autocomplete="email"')}
      ${input("휴대전화", "phone-input", "연락처 (선택)", "tel")}
      <button type="button" class="primary-button full-button" data-action="signup-next">다음 단계</button>
    </section>
    <section class="signup-step ${signupStep === 2 ? "" : "hidden"}" data-signup-step="2">
      ${input("아이디", "id-input", "영문, 숫자, _, ., - 3~64자", "text", 'required minlength="3" maxlength="64" autocomplete="username"')}
      ${input("비밀번호", "password-input", "12자 이상", "password", 'required minlength="12" maxlength="128" autocomplete="new-password"')}
      ${input("비밀번호 확인", "password-check", "비밀번호를 다시 입력해 주세요", "password", 'required minlength="12" maxlength="128" autocomplete="new-password"')}
      <div class="signup-step-actions"><button type="button" class="secondary-button" data-action="signup-back">이전</button><button type="button" class="primary-button" data-action="signup-next">다음 단계</button></div>
    </section>
    <section class="signup-step ${signupStep === 3 ? "" : "hidden"}" data-signup-step="3">
      ${input("학교·기관", "school-input", "학교 또는 기관명", "text", "required")}
      <div id="instructor-fields" class="instructor-fields hidden">
        <label class="field-label">강사 유형<select id="signup-instructor-type"><option value="personal">개인 강사</option><option value="company">업체 강사</option></select></label>
        <label class="field-label">주요 분야<select id="signup-category"><option value="">분야를 선택하세요</option>${PROGRAM_CATEGORIES.map((c) => `<option>${c}</option>`).join("")}</select></label>
        ${input("활동 반경(km)", "signup-distance", "예: 10", "number", 'min="0"')}
        ${input("강의 분야", "signup-subject", "예: 프로그래밍", "text", "required")}
        ${input("핵심 스킬", "signup-skills", "예: 파이썬, 프로젝트 수업")}
        ${input("대상·일정", "signup-audience", "예: 중학생, 평일 저녁")}
        <label class="field-label">강사 소개<textarea id="signup-about" rows="3" maxlength="1000" placeholder="강의 경험과 수업 방식을 소개해 주세요"></textarea></label>
      </div>
      <label class="check-line"><input id="signup-terms" type="checkbox" required> 이용약관 및 개인정보 수집·이용에 동의합니다.</label>
      <p id="signup-error" class="form-error" role="alert" aria-live="assertive"></p>
      <div class="signup-step-actions"><button type="button" class="secondary-button" data-action="signup-back">이전</button><button class="primary-button">가입 완료</button></div>
    </section>
    <p class="form-switch">이미 계정이 있나요? <a href="#/login">로그인</a></p>
  </form>`;
  const form = signup
    ? signupForm
    : forgot
      ? `<form class="auth-form" data-form="forgot"><p class="form-intro">${passwordChange ? "등록된 이메일로 본인 인증을 마치면 새 비밀번호를 설정할 수 있습니다." : "가입 시 등록한 이메일을 입력하고 본인 인증을 진행해 주세요."}</p>${input("이메일", "email-input", "가입한 이메일 주소", "email", user ? `required readonly value="${esc(user.email)}"` : "required")}<div class="verify-row"><input id="verify-code" placeholder="인증번호 6자리" maxlength="6" minlength="6" inputmode="numeric" aria-label="인증번호 6자리" required><button class="secondary-button" type="button" data-action="send-code">인증번호 받기</button></div><p class="verify-state" id="verify-state" aria-live="polite"></p><button class="primary-button full-button">본인 인증 후 다음</button><p class="form-switch"><a href="#/login">로그인으로 돌아가기</a></p></form>`
      : kind === "reset-password"
        ? `<form class="auth-form" data-form="reset-password"><p class="form-intro">본인 인증이 완료되었습니다. 새로운 비밀번호를 설정해 주세요.</p>${input("새 비밀번호", "password-input", "12자 이상 입력", "password", 'required minlength="12" maxlength="128"')}${input("새 비밀번호 확인", "password-check", "새 비밀번호 확인", "password", 'required minlength="12" maxlength="128"')}<button class="primary-button full-button">비밀번호 변경</button><p class="form-switch"><a href="#/login">로그인으로 돌아가기</a></p></form>`
        : `<form class="auth-form" data-form="${adminLogin ? "admin-login" : "login"}"><p class="form-intro">${adminLogin ? "승인된 관리자 계정으로 접속해 주세요." : "티처픽 계정으로 로그인해 주세요."}</p>${input(adminLogin ? "관리자 아이디" : "아이디", "login-id", adminLogin ? "관리자 아이디" : "아이디", "text", "required")}${input("비밀번호", "login-password", "비밀번호를 입력해 주세요", "password", "required")}<div class="login-options">${adminLogin ? "" : `<a href="#/forgot">비밀번호 찾기</a>`}</div><button class="primary-button full-button">${adminLogin ? "관리자 로그인" : "로그인"}</button>${!adminLogin ? `<div class="or-divider"><span>또는</span></div><p class="form-switch">아직 계정이 없나요? <a href="#/signup">교사·강사 회원가입</a></p><p class="form-switch muted">관리자라면 <a href="#/admin-login">운영자 콘솔 접속</a></p>` : ""}</form>`;
  return `<div class="auth-page"><header class="auth-header">${logo()}<nav><a href="#/login">로그인</a><a class="outline-link" href="#/signup">회원가입</a></nav></header><main class="auth-main"><section class="auth-promo"><span class="auth-pill">선생님을 위한 배움 연결 플랫폼</span><h1>${adminLogin ? "운영 현황을" : "배움이 이어지는 곳"}<br><em>${adminLogin ? "안전하게 관리합니다" : "오늘의 배움을 내일의 성장으로"}</em></h1><p>${adminLogin ? "관리자 전용 공간입니다. 승인된 계정으로 로그인해 주세요." : "강사와 수업을 찾고, 선생님끼리 경험을 나눠보세요."}</p><div class="promo-dots"><i></i><i></i><i></i></div></section><section class="auth-card"><div class="auth-title"><span>${adminLogin ? "관리자 공간" : "티처픽에 오신 것을 환영합니다"}</span><h2>${title}</h2></div>${form}</section></main></div>`;
}
function header(page) {
  const nav = [
    ["home", "홈"],
    ["community", "프로그램"],
    ["messages", "메시지"],
  ];
  return `<header class="topbar">${logo()}<nav class="main-nav">${nav.map(([id, label]) => `<a href="#/${id}" class="${page === id ? "active" : ""}">${label}${id === "messages" && user && unreadTotal ? `<i class="unread-dot"></i>` : ""}</a>`).join("")}</nav><div class="account-area">${user ? `<button class="icon-button" aria-label="메시지" data-nav="messages"><span class="header-mail-icon" aria-hidden="true">✉</span><b id="unread-count" class="unread-count">${unreadTotal || ""}</b></button><button class="profile-trigger" data-action="profile"><span class="avatar">${esc((user.name || "선생님").slice(0, 1))}</span><b>${esc(user.name || "선생님")} 님</b><span class="profile-chevron" aria-hidden="true">⌄</span></button>` : `<a class="text-button" href="#/login">로그인</a><a class="outline-link" href="#/signup">회원가입</a>`}</div>${user ? `<div id="profile-popover" class="profile-menu hidden"><a href="#/account">내 계정</a>${user.role === "instructor" ? '<a href="#/programs">프로그램 관리</a><a href="#/program">프로그램 등록</a>' : ""}<a href="#/password">비밀번호 변경</a><button data-action="logout">로그아웃</button></div>` : ""}</header>`;
}
const PROGRAM_CATEGORIES = [
  "IT·프로그래밍",
  "인문·교양",
  "비즈니스·창업",
  "마케팅·홍보",
  "경제",
  "리더십·자기계발",
  "진로",
];
function userShell(page, content, title, desc) {
  return `${header(page)}<main class="page-shell"><section class="page-heading"><div><div class="eyebrow"><b>${title}</b><i></i><span>티처픽</span></div><div class="heading-line"><h1>${title}</h1><p>${desc}</p></div></div>${page === "community" ? (user?.role === "instructor" ? '<a class="primary-button write-button program-create-link" href="#/program"><span>＋</span> 프로그램 등록</a>' : "") : ""}</section>${content}</main>`;
}
function homePage() {
  return `<section class="home-hero"><div><span class="eyebrow"></span><h2>필요한 업무를 이어가세요.</h2><p>강사·프로그램 탐색, 프로그램 게시물, 수업 리뷰를 이용할 수 있습니다.</p><form class="hero-search" data-form="quick-search"><input name="q" placeholder="강사 이름 또는 프로그램을 검색해 보세요"><button class="primary-button">검색</button></form></div><div class="hero-illustration" aria-hidden="true"><div class="hero-sun">✦</div><div class="hero-card mini-card"><span>선생님을 위한 공간</span><strong>교육 경험을<br>함께 나눠요.</strong></div></div></section><section class="content-section category-home"><div class="section-heading"><div><span class="eyebrow">분야별 탐색</span><h2>어떤 수업을 찾으세요?</h2><p>분야를 선택해 관련 프로그램을 살펴보세요.</p></div></div><div class="category-grid">${PROGRAM_CATEGORIES.map((c, i) => `<a class="category-tile" data-category="${esc(c)}" href="#/community"><span>${["⌘", "文", "↗", "✳", "₩", "◎", "➜"][i]}</span><b>${esc(c)}</b><small>프로그램 보기 →</small></a>`).join("")}</div></section><section class="content-section"><div class="section-heading"><div><span class="eyebrow">바로가기</span><h2>무엇을 하시겠어요?</h2><p>필요한 기능을 선택해 이동하세요.</p></div></div><div class="subject-grid"><a class="subject-card" href="#/community" data-open-catalog="instructors"><i>⌕</i><span>강사 찾기</span><b>프로그램에서 강사 보기 →</b></a><a class="subject-card" href="#/community" data-open-catalog="programs"><i>✎</i><span>프로그램</span><b>프로그램 둘러보기 →</b></a>${user?.role === "instructor" ? '<a class="subject-card" href="#/programs"><i>▤</i><span>내 프로그램</span><b>프로그램 관리 →</b></a>' : '<a class="subject-card" href="#/reviews"><i>★</i><span>수강 리뷰</span><b>리뷰 관리 →</b></a>'}<a class="subject-card" href="#/messages"><i>✉</i><span>메시지</span><b>대화 확인 →</b></a></div></section>`;
}
function moneyLabel(value) {
  const digits = String(value ?? "").replace(/[^0-9]/g, "");
  return digits
    ? `${Number(digits).toLocaleString("ko-KR")}원`
    : String(value || "수강료 협의");
}
function programRating(id) {
  const p = programs.find((x) => x.id === id);
  return { count: p?.review_count || 0, average: p?.average_rating || 0 };
}
function communityPage() {
  const mode =
    sessionStorage.getItem("teacherpick-proto-v4:catalog-mode") || "programs";
  const query = (
    sessionStorage.getItem(
      mode === "instructors"
        ? "teacherpick-proto-v4:search"
        : "teacherpick-proto-v4:program-query",
    ) || ""
  ).toLowerCase();
  const category =
    sessionStorage.getItem(
      mode === "instructors"
        ? "teacherpick-proto-v4:teacher-category"
        : "teacherpick-proto-v4:program-category",
    ) || "";
  const kind =
    sessionStorage.getItem("teacherpick-proto-v4:teacher-kind") || "";
  const distance = Number(
    sessionStorage.getItem(
      mode === "instructors"
        ? "teacherpick-proto-v4:teacher-distance"
        : "teacherpick-proto-v4:program-distance",
    ) || 0,
  );
  const maxPrice = Number(
    sessionStorage.getItem(
      mode === "instructors"
        ? "teacherpick-proto-v4:teacher-price"
        : "teacherpick-proto-v4:program-price",
    ) || 0,
  );
  const tabs = `<div class="catalog-mode-tabs" role="tablist"><button type="button" role="tab" aria-selected="${mode === "programs"}" class="${mode === "programs" ? "active" : ""}" data-catalog-mode="programs">프로그램</button><button type="button" role="tab" aria-selected="${mode === "instructors"}" class="${mode === "instructors" ? "active" : ""}" data-catalog-mode="instructors">강사</button></div>`;
  const categoryOptions = PROGRAM_CATEGORIES.map(
    (c) =>
      `<option value="${esc(c)}" ${category === c ? "selected" : ""}>${esc(c)}</option>`,
  ).join("");
  if (mode === "instructors") {
    const list = instructors;
    const cards = list
      .map(
        (x) =>
          `<button class="teacher-result" data-instructor="${esc(x.id)}"><span class="instructor-avatar">${esc((x.name || "강사").slice(0, 1))}</span><span class="teacher-card-copy"><b>${esc(x.name)} 강사</b><span>${esc(x.category || x.subject || "분야 미등록")} · ${x.instructorType === "company" ? "업체" : "개인"} 강사</span><small>${esc(x.school || "소속 정보 미등록")} ${x.distanceKm ? `· 활동 반경 ${esc(x.distanceKm)}km` : ""}</small></span><b class="teacher-score">프로필 보기 →</b></button>`,
      )
      .join("");
    return `<section class="program-catalog instructor-catalog">${tabs}<div class="program-filter-panel"><div class="search-main-bar"><input id="teacher-search" value="${esc(query)}" placeholder="강사 이름, 분야, 핵심 스킬 검색"><button class="primary-button" data-action="search-teachers">검색</button></div><div class="filter-strip"><select id="teacher-category"><option value="">전체 분야</option>${categoryOptions}</select><select id="teacher-kind"><option value="">개인·업체 전체</option><option value="personal" ${kind === "personal" ? "selected" : ""}>개인 강사</option><option value="company" ${kind === "company" ? "selected" : ""}>업체 강사</option></select><select id="teacher-distance"><option value="0">활동 반경 전체</option>${[5, 10, 20, 50].map((n) => `<option value="${n}" ${distance === n ? "selected" : ""}>${n}km 이내</option>`).join("")}</select><select id="teacher-price"><option value="0">수강료 전체</option>${[50000, 100000, 200000, 500000].map((n) => `<option value="${n}" ${maxPrice === n ? "selected" : ""}>${n.toLocaleString()}원 이하</option>`).join("")}</select><button type="button" class="secondary-button" data-action="filter-teachers">조건 적용</button></div></div><div class="list-meta"><span>강사 ${list.length}명</span><span>프로필을 선택해 등록 수업과 리뷰를 확인하세요.</span></div>${list.length ? `<div class="search-result-list">${cards}</div>` : `<div class="empty-state"><span>⌕</span><h2>조건에 맞는 강사가 없습니다</h2><p>검색어나 필터를 조정해 다시 찾아보세요.</p></div>`}</section>`;
  }
  const list = programs;
  const pages = Math.max(1, Math.ceil(catalogTotal / 8)),
    visible = list;
  return `<section class="program-catalog">${tabs}<form class="program-filter-panel" data-form="program-search"><div class="search-main-bar"><input id="program-search" value="${esc(query)}" placeholder="프로그램명, 분야, 기술 검색"><button class="primary-button">검색</button></div><div class="filter-strip"><select id="program-category"><option value="">전체 분야</option>${categoryOptions}</select><select id="program-distance"><option value="0">거리 전체</option>${[5, 10, 20, 50].map((n) => `<option value="${n}" ${distance === n ? "selected" : ""}>활동 반경 ${n}km 이내</option>`).join("")}</select><select id="program-price"><option value="0">금액 전체</option>${[50000, 100000, 200000, 500000].map((n) => `<option value="${n}" ${maxPrice === n ? "selected" : ""}>${n.toLocaleString()}원 이하</option>`).join("")}</select><button type="submit" class="secondary-button">조건 적용</button></div></form><div class="list-meta"><span>프로그램 ${catalogTotal}개</span><select id="program-sort"><option value="latest" ${currentSort === "latest" ? "selected" : ""}>최신순</option><option value="rating" ${currentSort === "rating" ? "selected" : ""}>평점순</option><option value="comments" ${currentSort === "comments" ? "selected" : ""}>댓글 많은 순</option></select></div>${
    visible.length
      ? `<div class="program-card-grid">${visible
          .map((p) => {
            const rating = programRating(p.id);
            return `<button class="program-card" data-post="${p.id}"><div class="program-card-art"><span class="badge">${esc(p.category || p.subject || "프로그램")}</span><span class="program-card-mark">✦</span></div><div class="program-card-body"><div class="program-card-meta"><span>${esc(p.author || "강사")} · ${esc(p.instructorType === "company" ? "업체 강사" : "개인 강사")}</span><span>댓글 ${p.comments || 0}</span></div><h3>${esc(p.title)}</h3><p>${esc(p.description || "프로그램 소개가 등록되지 않았습니다.")}</p><div class="program-card-bottom"><b>★ ${rating.average ? rating.average.toFixed(1) : "신규"} <small>(${rating.count})</small></b><strong>${esc(moneyLabel(p.price))}</strong></div><small>${esc(p.schedule || "일정 협의")} · 활동 반경 ${esc(p.distanceKm ?? "-")}km</small></div></button>`;
          })
          .join(
            "",
          )}</div><div class="pagination"><button data-page="prev" ${currentPage === 1 ? "disabled" : ""}>‹</button>${Array.from({ length: pages }, (_, i) => `<button data-page="${i + 1}" class="${currentPage === i + 1 ? "active" : ""}">${i + 1}</button>`).join("")}<button data-page="next" ${currentPage === pages ? "disabled" : ""}>›</button></div>`
      : `<div class="empty-state"><span>▤</span><h2>${query || category ? "조건에 맞는 프로그램이 없습니다" : "등록된 프로그램이 없습니다"}</h2><p>분야와 조건을 바꾸어 다시 확인해 보세요.</p>${user?.role === "instructor" ? '<a class="primary-button" href="#/program">프로그램 등록</a>' : ""}</div>`
  }</section>`;
}
function programDetailPage() {
  const id = sessionRead("teacherpick-proto-v4:selected-post", selectedPost),
    current = programs.find((p) => String(p.id) === String(id));
  if (!current)
    return `<section class="empty-state"><h2>프로그램을 찾을 수 없습니다</h2><a class="primary-button" href="#/community">프로그램 목록</a></section>`;
  selectedPost = current.id;
  const instructor =
      instructors.find((x) => String(x.id) === String(current.owner)) ||
      people.find((x) => String(x.id) === String(current.owner)),
    rating = programRating(current.id),
    commentsForProgram = postComments().map((c) => ({
      ...c,
      own: c.authorId === user?.id,
      replies: (c.replies || []).map((r) => ({
        ...r,
        own: r.authorId === user?.id,
      })),
    })),
    ownerTools =
      user?.id === current.owner
        ? `<div class="owner-tools"><button class="text-button" data-action="edit-program-post">수정</button><button class="text-button danger" data-action="delete-program-post">삭제</button></div>`
        : "";
  return `<section class="program-detail-layout"><article class="detail-card program-detail-card"><a class="back-link" href="#/community">← 프로그램 목록</a><div class="detail-topline"><span class="badge">${esc(current.category || current.subject || "프로그램")}</span><span>${esc(current.skills || "")}</span></div><h2>${esc(current.title)}</h2><div class="program-rating-summary"><strong>★ ${rating.average ? rating.average.toFixed(1) : "신규 프로그램"}</strong><span>${rating.count}개 평점</span><span>댓글 ${current.comments || 0}</span></div><div class="post-byline"><a href="#/instructor-profile" data-instructor="${esc(instructor?.id || current.owner)}">${esc(instructor?.name || current.author || "강사")} 프로필 보기</a><span>${esc(instructor?.school || current.school || "")}</span><time>${esc(current.date || "")}</time></div>${ownerTools}${current.owner === user?.id ? "" : [1, -1].map((v) => `<button class="text-button" data-vote="${v}" aria-pressed="${reaction.current === v}">${v === 1 ? "추천" : "비추천"} <b>${v === 1 ? reaction.likes : reaction.dislikes}</b></button>`).join("")}<p class="detail-body">${esc(current.description || "")}</p><div class="profile-facts"><p><b>대상·정원</b><span>${esc([current.audience, current.scale].filter(Boolean).join(" · "))}</span></p><p><b>일정·장소</b><span>${esc(current.schedule || "미등록")}</span></p><p><b>분야</b><span>${esc(current.category || current.subject || "미등록")}</span></p><p><b>강사 유형</b><span>${current.instructorType === "company" ? "업체" : "개인"}</span></p><p><b>수강료</b><span>${esc(moneyLabel(current.price))}</span></p><p><b>거리</b><span>활동 반경 ${esc(current.distanceKm ?? "-")}km</span></p></div>${current.attachments?.length ? `<div class="attachment-row">${current.attachments.map((a) => `<a class="attachment-pill" href="${esc(apiRoot.href)}/posts/${current.id}/attachments/${a.id}" download>📎 ${esc(a.filename)}</a>`).join("")}</div>` : ""}<div class="detail-divider"></div><section class="program-review-summary"><div><span class="eyebrow">프로그램 평점</span><h3>수강 평점과 리뷰</h3></div><strong>★ ${rating.average ? rating.average.toFixed(1) : "—"} <small>${rating.count}개</small></strong></section>${
    reviews
      .filter((r) => String(r.programId) === String(current.id))
      .map(
        (r) =>
          `<article class="program-review-row"><b>${"★".repeat(Number(r.rating) || 0)} <small>${Number(r.rating) || 0}.0</small></b><span>${esc(r.author || "회원")} · ${esc(r.date || "")}</span><p>${esc(r.text || "")}</p></article>`,
      )
      .join("") || '<p class="muted-copy">아직 등록된 평점이 없습니다.</p>'
  }<div class="detail-divider"></div><div class="comment-heading"><h3>댓글 ${current.comments || 0}</h3><span>평점은 프로그램당 한 번 등록할 수 있습니다.</span></div><div class="comments">${commentsForProgram.map((c) => `<div class="comment" data-comment="${c.id}"><div class="comment-head"><strong>${esc(c.author)}</strong>${c.own ? '<span class="author-tag">나</span>' : ""}${c.rating ? `<span class="comment-rating">★ ${Number(c.rating)}.0</span>` : ""}<time>${esc(c.time)}</time></div><p class="comment-text">${esc(c.body)}</p>${c.own ? `<form class="comment-edit-form hidden" data-form="edit-comment"><input type="hidden" value="${c.id}"><textarea class="comment-edit-input" maxlength="300" required>${esc(c.body)}</textarea><div class="comment-edit-actions"><button type="button" class="text-button" data-action="cancel-comment-edit">취소</button><button class="text-button" type="submit">수정 저장</button></div></form>` : ""}<div class="comment-tools"><button class="text-button" data-action="reply">답글</button>${c.own ? `<button class="text-button" data-action="edit-comment">수정</button><button class="text-button danger" data-delete-comment="${c.id}">삭제</button>` : ""}</div>${(c.replies || []).map((r) => `<div class="nested-comment"><img class="reply-arrow" src="${img("corner-down-right")}" alt=""><span><b>${esc(r.author)}</b> ${esc(r.body)}</span>${r.own ? `<button class="text-button danger" data-delete-reply="${r.id}">삭제</button>` : ""}</div>`).join("")}<form class="reply-compose hidden" data-form="reply"><input type="hidden" value="${c.id}"><input class="reply-input" maxlength="300" placeholder="답글을 입력해 주세요"><button class="secondary-button">답글 등록</button></form></div>`).join("")}</div><form class="comment-compose comment-rating-compose" data-form="comment"><div class="comment-rating-control ${reviews.some((r) => r.authorId === user?.id) ? "hidden" : ""}"><b>수업 평점</b><div class="comment-rating-stars" role="radiogroup" aria-label="수업 평점">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="${commentRating >= n ? "active" : ""}" data-comment-rating="${n}" role="radio" aria-checked="${commentRating === n}" aria-label="${n}점">★</button>`).join("")}</div><span id="comment-rating-label">${commentRating ? `${commentRating}점 선택됨` : "별점 선택 시 리뷰도 등록됩니다"}</span></div><div class="compose-input-wrap"><textarea id="comment-input" maxlength="300" placeholder="${user ? "평점과 함께 프로그램 댓글을 남겨 주세요" : "댓글을 작성하려면 로그인해 주세요"}" ${user ? "" : "disabled"}></textarea><div class="char-count"><span id="char-count">0</span> / 300</div></div><button class="primary-button" ${user ? "" : 'data-action="require-login"'}>등록</button></form></article></section>`;
}
function instructorProfilePage() {
  const id = sessionRead(
      "teacherpick-proto-v4:selected-instructor",
      selectedInstructor,
    ),
    i = instructors.find((x) => String(x.id) === String(id));
  if (!i)
    return `<section class="empty-state"><h2>강사 프로필을 찾을 수 없습니다</h2><a class="primary-button" href="#/community" data-open-catalog="instructors">강사 보기</a></section>`;
  const classes = programs.filter((p) => String(p.owner) === String(i.id)),
    classReviews = reviews.filter(
      (r) =>
        String(r.instructorId) === String(i.id) ||
        classes.some((p) => String(p.id) === String(r.programId)),
    );
  return `<section class="instructor-detail-layout"><a class="back-link" href="#/community" data-open-catalog="instructors">← 강사 목록</a><article class="instructor-detail-card"><div class="instructor-detail-hero"><div class="instructor-avatar large">${esc((i.name || "강사").slice(0, 1))}</div><div><span class="badge">${i.instructorType === "company" ? "업체 강사" : "개인 강사"}</span><h2>${esc(i.name)} 강사</h2><p>${esc(i.subject || "분야 미등록")} · ${esc(i.school || "소속 미등록")}</p></div><button class="primary-button" data-action="contact-instructor">메시지 문의</button></div><p class="profile-about">${esc(i.about || "강사 소개가 등록되지 않았습니다.")}</p><div class="profile-facts"><p><b>강의 분야</b><span>${esc(i.category || i.subject || "미등록")}</span></p><p><b>강사 유형</b><span>${i.instructorType === "company" ? "업체" : "개인"}</span></p><p><b>학교·기관</b><span>${esc(i.school || "미등록")}</span></p><p><b>핵심 스킬</b><span>${esc(i.skills || "미등록")}</span></p><p><b>대상·일정</b><span>${esc(i.audience || "미등록")}</span></p><p><b>활동 반경</b><span>${esc(i.distanceKm ?? "미등록")}km</span></p></div><div class="profile-section"><h3>등록 수업 <small>${classes.length}</small></h3>${classes.length ? classes.map((p) => `<button class="profile-class-card" data-post="${p.id}"><b>${esc(p.title)}</b><span>${esc(p.category || p.subject || "프로그램")} · ${esc(p.schedule || "일정 미등록")}</span><strong>${esc(moneyLabel(p.price))}</strong></button>`).join("") : '<p class="muted-copy">등록된 수업이 없습니다.</p>'}</div><div class="profile-section"><h3>전체 리뷰 <small>${classReviews.length}</small></h3>${classReviews.map((r) => `<article class="program-review-row"><b>${"★".repeat(Number(r.rating) || 0)} <small>${Number(r.rating) || 0}.0</small></b><span>${esc(r.author || "회원")} · ${esc(r.date || "")}</span><p>${esc(r.text)}</p></article>`).join("") || '<p class="muted-copy">등록된 리뷰가 없습니다.</p>'}</div></article></section>`;
}
function programPage() {
  const item = programs.find((p) => p.id === editingProgram) || {};
  const value = (key) => esc(item[key] ?? "");
  return `<section class="wide-panel"><div class="panel-title"><div><span class="eyebrow">프로그램 · 작성</span><h2>${editingProgram ? "프로그램 수정" : "새 프로그램 등록"}</h2><p>분야와 수업 정보, 대상과 금액을 입력하세요.</p></div><a class="text-button" href="#/programs">내 프로그램 목록 →</a></div><form class="program-form" data-form="program"><label class="field-label">프로그램명<input id="program-title" value="${value("title")}" maxlength="200" required></label><label class="field-label">기본 분야<select id="program-category" required><option value="">분야를 선택하세요</option>${[...new Set([...PROGRAM_CATEGORIES, item.category].filter(Boolean))].map((c) => `<option ${item.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label><label class="field-label">핵심 스킬·기술 스택<input id="program-skills" value="${value("skills")}" placeholder="예: 파이썬, 프로젝트 수업, 협업"></label><label class="field-label span-two">수업 소개<textarea id="program-description" rows="4" maxlength="30000" required>${value("description")}</textarea></label><div class="form-columns"><label class="field-label">대상<input required maxlength="80" id="program-audience" value="${value("audience")}"></label><label class="field-label">정원<input id="program-scale" required maxlength="80" value="${value("scale")}"></label><label class="field-label">일정 및 장소<input id="program-schedule" value="${value("schedule")}"></label><label class="field-label">수강료(원)<input id="program-price" type="number" min="0" max="2147483647" value="${value("price")}" placeholder="금액 협의 시 비워 두세요"></label><label class="field-label">활동 반경(km)<select id="program-distance"><option value="">선택</option>${[...new Set([5, 10, 20, 50, item.distanceKm].filter((n) => n != null))].map((n) => `<option value="${n}" ${item.distanceKm != null && Number(item.distanceKm) === n ? "selected" : ""}>${n}km</option>`).join("")}</select></label><label class="field-label span-two">첨부파일<input id="program-file" type="file" accept=".jpg,.jpeg,.png,.pdf" multiple><small>${item.attachments?.length ? `기존 첨부: ${item.attachments.map((a) => `<label><input type="checkbox" data-remove-file="${a.id}"> ${esc(a.filename)} 삭제</label>`).join("")}` : "PNG, JPG, PDF · 각 5MB 이하, 최대 5개"}</small></label></div><div class="form-actions"><span></span><button type="button" class="secondary-button" data-action="cancel-program">취소</button><button class="primary-button">${editingProgram ? "수정 완료" : "프로그램 등록"}</button></div></form></section>`;
}
function programsPage() {
  const own = programs.filter((p) => p.owner === user?.id);
  return `<section class="wide-panel"><div class="section-heading"><div><span class="eyebrow">내 프로그램</span><h2>등록 프로그램</h2><p>프로그램 내용을 확인하고 수정할 수 있어요.</p></div><button class="primary-button" data-action="new-program">＋ 프로그램 등록</button></div>${own.length ? own.map((p) => `<article class="review-item program-item"><span class="badge">${esc(p.subject || "프로그램")}</span><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p><small>${esc(p.schedule || "일정 미등록")} · ${esc(moneyLabel(p.price))}</small><div class="review-tools"><button class="text-button" data-edit-program="${p.id}">수정</button><button class="text-button danger" data-delete-program="${p.id}">삭제</button></div></article>`).join("") : `<div class="empty-state"><span>✦</span><h3>등록한 프로그램이 아직 없어요</h3><p>프로그램 정보를 등록하고 필요한 학교와 연결해 보세요.</p><button class="primary-button" data-action="new-program">첫 프로그램 등록하기</button></div>`}</section>`;
}
function messagesPage() {
  if (!conversations.length)
    return `<section class="message-layout message-empty"><div class="empty-state wide-panel message-empty-card"><span>✦</span><h3>대화방이 없습니다</h3><p>강사 프로필에서 문의를<br>시작해 보세요.</p><a href="#/community" data-open-catalog="instructors">강사 찾기</a></div></section>`;
  const c = conversations[selectedConversation % conversations.length];
  return `<section class="message-layout"><aside class="message-list"><div class="message-list-head"><h2>메시지</h2><p>강사와 나눈 대화를 확인하세요.</p><input id="room-search" placeholder="이름 또는 강사 검색"></div>${roomButtons()}</aside><article class="message-thread"><header><span class="instructor-avatar">${esc(c.name.slice(-1))}</span><div><b>${esc(c.name)}</b><small>${esc(c.subject)}</small></div><button class="text-button leave-button" data-action="leave-conversation">대화방 나가기</button></header><div class="message-stream">${threadContent(c)}</div><form class="message-compose" data-form="message"><div id="message-file-preview" class="message-file-preview hidden" role="status"><span>📎 <b id="message-file-name"></b><small>첨부 준비 완료</small></span><button type="button" class="text-button danger" data-action="remove-message-file">첨부 취소</button></div><label class="attach-button" title="파일 첨부" aria-label="파일 첨부">＋<input type="file" accept=".jpg,.jpeg,.png,.pdf" id="message-file"></label><textarea id="message-input" placeholder="메시지를 입력하세요"></textarea><button class="primary-button">보내기</button></form></article></section>`;
}
function reviewsPage() {
  const list = reviews.map((r, sourceIndex) => ({ ...r, sourceIndex }));
  return `<section class="wide-panel"><div class="section-heading"><div><span class="eyebrow">수강 후기</span><h2>수강 리뷰</h2><p>수업 경험과 리뷰를 확인하세요.</p></div><div class="review-head-actions"><select id="review-sort"><option value="latest" ${reviewSort === "latest" ? "selected" : ""}>최신순</option><option value="rating" ${reviewSort === "rating" ? "selected" : ""}>평점순</option></select><button class="primary-button" data-action="review">리뷰 작성</button></div></div><div class="review-list">${list.length ? list.map((r) => `<article class="review-item"><div class="review-stars">${"★".repeat(Number(r.rating) || 0)} <b>${Number(r.rating) || 0}.0</b></div><h3>${esc(r.program)}</h3><p>${esc(r.text)}</p><small>${esc(r.author || "교사")} · ${esc(r.date)}</small>${r.authorId === user?.id ? `<div class="review-tools"><button class="text-button" data-edit-review="${r.sourceIndex}">수정</button><button class="text-button danger" data-delete-review="${r.sourceIndex}">삭제</button></div>` : ""}</article>`).join("") : `<div class="empty-state"><span>✦</span><h3>등록된 리뷰가 없습니다</h3><p>수강한 프로그램에 리뷰를 남기면 여기에 표시됩니다.</p></div>`}</div></section>`;
}
function accountPage() {
  return `<section class="wide-panel narrow-panel"><div class="panel-title"><div><span class="eyebrow">내 계정</span><h2>내 계정 정보</h2><p>프로필과 학교 정보를 관리합니다.</p></div></div><form data-form="account" class="program-form"><label class="field-label">이름<input id="account-name" value="${esc(user?.name || "")}" required></label><label class="field-label">이메일<input id="account-email" type="email" value="${esc(user?.email || "")}" required></label><label class="field-label">학교·기관<input id="account-school" value="${esc(user?.school || "")}"></label><label class="field-label">휴대전화<input id="account-phone" type="tel" value="${esc(user?.phone || "")}"></label><label class="field-label">아이디<input id="account-id" value="${esc(user?.username || "")}" disabled></label><label class="field-label">이메일 변경 시 현재 비밀번호<input type="password" autocomplete="current-password" id="account-password"></label><div class="form-actions"><span></span><button class="primary-button">정보 저장</button></div></form></section>`;
}
function reviewModal() {
  const current = editingReview !== null ? reviews[editingReview] : null;
  return `<form class="modal-card" data-form="review"><header><div><span class="eyebrow">수강 후기 · 리뷰</span><h2>${current ? "리뷰 수정" : "수강 리뷰 작성"}</h2></div><button type="button" class="close-button" data-action="close-modal">×</button></header><label class="field-label">수강한 프로그램<select id="review-program" ${current ? "disabled" : ""} required>${programs.map((p) => `<option value="${esc(p.id)}" ${current?.programId === p.id ? "selected" : ""}>${esc(p.title)}</option>`).join("")}</select></label><div class="field-label">수업 만족도<div class="rating-picker"><button type="button" data-rating="1">★</button><button type="button" data-rating="2">★</button><button type="button" data-rating="3">★</button><button type="button" data-rating="4">★</button><button type="button" data-rating="5" class="active">★</button></div></div><label class="field-label">수업 후기<textarea id="review-text" rows="5" maxlength="3000" required>${esc(current?.text || "")}</textarea></label><div class="form-actions"><span></span><button type="button" class="secondary-button" data-action="close-modal">취소</button><button class="primary-button">${current ? "수정 완료" : "리뷰 등록"}</button></div></form>`;
}
function adminHeader(page) {
  const nav = [
    ["admin-accounts", "계정 관리"],
    ["admin-posts", "게시물 관리"],
    ["admin-logs", "활동 로그"],
  ];
  return `<header class="topbar admin-topbar">${logo()}<nav class="main-nav">${nav.map(([id, l]) => `<a href="#/${id}" class="${page === id ? "active" : ""}">${l}</a>`).join("")}</nav><div class="account-area"><span class="admin-name">운영자</span><button class="secondary-button" data-action="admin-logout">로그아웃</button></div></header>`;
}
function adminShell(page, content, title, desc) {
  return `${adminHeader(page)}<main class="page-shell"><section class="page-heading"><div><div class="eyebrow"><b>운영 현황</b><i></i><span>관리자 공간</span></div><div class="heading-line"><h1>${title}</h1><p>${desc}</p></div></div></section>${content}</main>`;
}
function accountTable() {
  adminAccountRows = people.map((p) => ({
    ...p,
    kind: p.role === "teacher" ? "교사" : "강사",
    status: "활성",
    source: "user",
  }));
  return adminAccountRows.length
    ? `<div class="table-wrap"><table><thead><tr><th>이름</th><th>유형</th><th>이메일</th><th>상태</th><th></th></tr></thead><tbody>${adminAccountRows.map((r, i) => `<tr><td><b>${esc(r.name)}</b></td><td>${r.kind}</td><td>${esc(r.email)}</td><td><span class="status-pill">${r.status}</span></td><td><button class="text-button" data-account-detail="${i}">상세 보기</button></td></tr>`).join("")}</tbody></table></div>`
    : `<div class="empty-state"><h3>등록된 계정이 없습니다</h3><p>교사·강사 회원이 가입하면 목록에 표시됩니다.</p></div>`;
}
function postTable() {
  if (!programs.length)
    return `<div class="empty-state"><p>등록된 프로그램이 없습니다.</p></div>`;
  return `<div class="table-wrap"><table><thead><tr><th>프로그램</th><th>작성자</th><th>과목</th><th>등록일</th><th></th></tr></thead><tbody>${programs.map((p) => `<tr><td><b>${esc(p.title)}</b></td><td>${esc(p.author)}</td><td>${esc(p.subject)}</td><td>${esc(p.date || "")}</td><td><button class="text-button danger" data-admin-delete-post="${p.id}">삭제</button></td></tr>`).join("")}</tbody></table></div>`;
}
function logRows() {
  return auditLogs.length
    ? auditLogs
        .map(
          (x) =>
            `<div class="log-row"><span class="log-dot"></span><span>${esc(x.text)}</span><small>${esc(x.at)}</small></div>`,
        )
        .join("")
    : `<div class="empty-state"><p>기록된 운영 활동이 없습니다.</p></div>`;
}
function adminPage(page) {
  if (page === "admin-accounts")
    return adminShell(
      page,
      `<section class="wide-panel admin-content"><div class="section-heading"><div><h2>계정 관리</h2><p>교사·강사 계정을 조회하고 상세 정보를 확인합니다.</p></div><input class="table-search" placeholder="이름 또는 이메일 검색"></div>${accountTable()}</section>`,
      "계정 관리",
      "계정 조회·상태 확인",
    );
  if (page === "admin-posts")
    return adminShell(
      page,
      `<section class="wide-panel admin-content"><div class="section-heading"><div><h2>게시물 관리</h2><p>게시물을 조회하고 필요 시 삭제합니다.</p></div></div>${postTable()}</section>`,
      "게시물 관리",
      "게시물 조회·삭제",
    );
  if (page === "admin-logs")
    return adminShell(
      page,
      `<section class="wide-panel admin-content"><div class="section-heading"><div><h2>운영 활동 기록</h2><p>계정 및 게시물 관리 기록을 확인합니다.</p></div></div>${logRows()}</section>`,
      "활동 로그",
      "운영 활동 기록 확인",
    );
  return `<section class="empty-state"><h2>페이지를 찾을 수 없습니다</h2><a href="#/admin-accounts">계정 관리로 이동</a></section>`;
}
function draw() {
  try {
    const page = route();
    if (page === "signup" && window.lastPage !== "signup") signupStep = 1;
    window.lastPage = page;
    if (page === "search") {
      sessionStorage.setItem(
        "teacherpick-proto-v4:catalog-mode",
        "instructors",
      );
      go("community");
      return;
    }
    const authRoutes = ["login", "signup", "forgot", "admin-login", "password"];
    const adminRoutes = ["admin-accounts", "admin-posts", "admin-logs"];
    const publicRoutes = ["home"];
    const pageMap = {
      home: ["home", "홈", "교육 업무를 이어가세요."],
      community: [
        "community",
        "프로그램",
        "분야와 조건에 맞는 교육 프로그램을 찾아보세요.",
      ],
      "program-detail": [
        "program-detail",
        "프로그램 상세",
        "수업 내용과 별점·댓글을 확인합니다.",
      ],
      "instructor-profile": [
        "instructor-profile",
        "강사 프로필",
        "강사의 소개와 등록 수업, 전체 리뷰를 확인합니다.",
      ],
      messages: ["messages", "메시지", "강사와 수업 내용을 상담합니다."],
      program: ["program", "프로그램 등록", "명세된 수업 정보를 등록합니다."],
      programs: ["programs", "프로그램 관리", "등록한 프로그램을 관리합니다."],
      reviews: [
        "reviews",
        "수강 리뷰",
        "수업 경험 리뷰를 작성하고 관리합니다.",
      ],
      account: ["account", "내 계정", "계정 정보를 관리합니다."],
      password: ["password", "비밀번호 변경", "계정 비밀번호를 변경합니다."],
    };
    if (
      !authRoutes.includes(page) &&
      page !== "reset-password" &&
      !adminRoutes.includes(page) &&
      !pageMap[page]
    ) {
      $("app").innerHTML =
        `${header("")}<main class="page-shell"><section class="empty-state"><h1>페이지를 찾을 수 없습니다</h1><p>주소를 확인하거나 홈으로 이동하세요.</p><a class="primary-button" href="#/home">홈으로</a></section></main>`;
      return;
    }
    if (adminRoutes.includes(page) && !admin) {
      go("admin-login");
      return;
    }
    if (authRoutes.includes(page) || page === "reset-password") {
      if (page === "password" && !user) {
        go("login");
        return;
      }
      if (page === "reset-password" && !recovery?.ticket) {
        go("forgot");
        return;
      }
      $("app").innerHTML = authPage(page);
      bind();
      return;
    }
    if (admin) {
      $("app").innerHTML = adminPage(page);
      bind();
      return;
    }
    if (
      user &&
      ["program", "programs"].includes(page) &&
      user.role !== "instructor"
    ) {
      toast("프로그램 관리는 강사 계정에서 이용할 수 있습니다.");
      go("home");
      return;
    }
    if (!user && !publicRoutes.includes(page)) {
      go("login");
      return;
    }
    const [kind, title, desc] = pageMap[page],
      content = {
        home: homePage,
        community: communityPage,
        "program-detail": programDetailPage,
        "instructor-profile": instructorProfilePage,
        messages: messagesPage,
        program: programPage,
        programs: programsPage,
        reviews: reviewsPage,
        account: accountPage,
      }[page]();
    $("app").innerHTML = userShell(kind, content, title, desc);
    bind();
  } catch (error) {
    console.error("Page render failed", error);
    const root = $("app");
    if (root)
      root.innerHTML = `<main class="page-shell"><section class="empty-state"><h1>화면을 불러오지 못했습니다</h1><p>페이지를 새로고침한 뒤 다시 시도해 주세요.</p><button class="primary-button" onclick="location.reload()">새로고침</button></section></main>`;
  }
}
function once(el, event, handler) {
  if (!el || el.dataset.bound === "true") return;
  el.dataset.bound = "true";
  el.addEventListener(event, handler);
}
function bind() {
  document
    .querySelectorAll("[data-nav]")
    .forEach((el) => once(el, "click", () => go(el.dataset.nav)));
  document.querySelectorAll("[data-instructor]").forEach((el) =>
    once(el, "click", (e) => {
      e.preventDefault();
      selectedInstructor = el.dataset.instructor;
      sessionWrite(
        "teacherpick-proto-v4:selected-instructor",
        selectedInstructor,
      );
      go("instructor-profile");
    }),
  );
  document.querySelectorAll("[data-category]").forEach((el) =>
    once(el, "click", (e) => {
      e.preventDefault();
      sessionStorage.setItem("teacherpick-proto-v4:catalog-mode", "programs");
      sessionStorage.setItem(
        "teacherpick-proto-v4:program-category",
        el.dataset.category,
      );
      currentPage = 1;
      go("community");
    }),
  );
  document.querySelectorAll("[data-open-catalog]").forEach((el) =>
    once(el, "click", (e) => {
      e.preventDefault();
      sessionStorage.setItem(
        "teacherpick-proto-v4:catalog-mode",
        el.dataset.openCatalog,
      );
      go("community");
    }),
  );
  document.querySelectorAll("[data-catalog-mode]").forEach((el) =>
    once(el, "click", () => {
      sessionStorage.setItem(
        "teacherpick-proto-v4:catalog-mode",
        el.dataset.catalogMode,
      );
      currentPage = 1;
      render();
    }),
  );
  document.querySelectorAll("[data-profile-tab]").forEach((el) =>
    once(el, "click", () => {
      document
        .querySelectorAll("[data-profile-tab]")
        .forEach((t) => t.classList.toggle("selected", t === el));
      document
        .querySelectorAll("[data-profile-view]")
        .forEach((v) =>
          v.classList.toggle(
            "hidden",
            v.dataset.profileView !== el.dataset.profileTab,
          ),
        );
    }),
  );
  document.querySelectorAll("[data-post]").forEach((el) =>
    once(el, "click", () => {
      selectedPost = Number(el.dataset.post);
      sessionWrite("teacherpick-proto-v4:selected-post", selectedPost);
      go("program-detail");
    }),
  );
  document.querySelectorAll("[data-conversation]").forEach((el) =>
    once(el, "click", () => {
      disconnect();
      roomId = conversations[Number(el.dataset.conversation)].id;
      render();
    }),
  );
  document
    .querySelectorAll("[data-action]")
    .forEach((el) =>
      once(el, "click", (e) =>
        guard(() => action(el.dataset.action, e, el), el),
      ),
    );
  document.querySelectorAll("[data-form]").forEach((el) =>
    once(el, "submit", (e) => {
      e.preventDefault();
      guard(() => submit(el), el);
    }),
  );
  const roleSelect = $("signup-role");
  if (roleSelect) {
    const updateRole = () => {
      const block = $("instructor-fields"),
        required = block?.querySelector("#signup-subject");
      block?.classList.toggle("hidden", roleSelect.value !== "instructor");
      if (required) required.required = roleSelect.value === "instructor";
    };
    once(roleSelect, "change", updateRole);
    updateRole();
  }
  const signupForm = document.querySelector('[data-form="signup"]');
  if (signupForm) {
    signupForm.addEventListener("input", () => {
      const error = $("signup-error");
      if (error) error.textContent = "";
    });
    signupForm.addEventListener("change", () => {
      const error = $("signup-error");
      if (error) error.textContent = "";
    });
  }
  once($("teacher-search"), "keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      applySearch("teacher");
    }
  });
  once($("comment-input"), "input", (e) => {
    if ($("char-count")) $("char-count").textContent = e.target.value.length;
  });
  document.querySelectorAll("[data-comment-rating]").forEach((el) =>
    once(el, "click", () => {
      commentRating = Number(el.dataset.commentRating);
      document.querySelectorAll("[data-comment-rating]").forEach((button) => {
        button.classList.toggle(
          "active",
          Number(button.dataset.commentRating) <= commentRating,
        );
        button.setAttribute(
          "aria-checked",
          String(Number(button.dataset.commentRating) === commentRating),
        );
      });
      if ($("comment-rating-label"))
        $("comment-rating-label").textContent = `${commentRating}점 선택됨`;
    }),
  );
  once($("message-file"), "change", (e) => {
    const file = e.target.files?.[0],
      preview = $("message-file-preview"),
      name = $("message-file-name");
    if (!file || !preview || !name) return;
    name.textContent = file.name;
    preview.classList.remove("hidden");
    toast(`파일을 첨부했습니다: ${file.name}`);
  });
  document.querySelectorAll("[data-edit-program]").forEach((el) =>
    once(el, "click", () => {
      editingProgram = Number(el.dataset.editProgram);
      go("program");
    }),
  );
  document.querySelectorAll("[data-edit-review]").forEach((el) =>
    once(el, "click", () => {
      editingReview = Number(el.dataset.editReview);
      openModal(reviewModal());
      window.currentRating = Number(reviews[editingReview].rating) || 5;
      document
        .querySelectorAll("[data-rating]")
        .forEach((b) =>
          b.classList.toggle(
            "active",
            Number(b.dataset.rating) <= window.currentRating,
          ),
        );
    }),
  );
  once($("review-sort"), "change", () => {
    reviewSort = $("review-sort").value;
    render();
  });
  document
    .querySelectorAll("[data-account-detail]")
    .forEach((el) =>
      once(el, "click", () =>
        guard(() => accountDetail(Number(el.dataset.accountDetail)), el),
      ),
    );
  document.querySelectorAll("[data-rating]").forEach((el) =>
    once(el, "click", () => {
      window.currentRating = Number(el.dataset.rating);
      document
        .querySelectorAll("[data-rating]")
        .forEach((button) =>
          button.classList.toggle(
            "active",
            Number(button.dataset.rating) <= window.currentRating,
          ),
        );
    }),
  );
  document.querySelectorAll("[data-page]").forEach((el) =>
    once(el, "click", () => {
      if (el.disabled) return;
      const value = el.dataset.page;
      currentPage =
        value === "prev"
          ? Math.max(1, currentPage - 1)
          : value === "next"
            ? currentPage + 1
            : Number(value);
      render();
    }),
  );
  once($("program-sort"), "change", () => {
    currentSort = $("program-sort").value;
    currentPage = 1;
    render();
  });
  bindRemote();
  once(document.querySelector(".table-search"), "input", (e) =>
    document
      .querySelectorAll(".table-wrap tbody tr")
      .forEach(
        (row) =>
          (row.hidden = !row.innerText
            .toLowerCase()
            .includes(e.target.value.toLowerCase())),
      ),
  );
}
function moveSignupStep(delta) {
  const fail = (message) => {
    toast(message);
    return false;
  };
  if (delta > 0 && signupStep === 1) {
    const email = $("email-input")?.value.trim() || "";
    if (!$("signup-role")?.value || !$("name-input")?.value.trim())
      return fail("회원 유형과 이름을 입력해 주세요.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return fail("이메일 주소를 확인해 주세요.");
  }
  if (delta > 0 && signupStep === 2) {
    const username = $("id-input")?.value.trim() || "",
      password = $("password-input")?.value || "";
    if (!/^[a-zA-Z0-9_.-]{3,64}$/.test(username))
      return fail(
        "아이디는 영문, 숫자, _, ., - 조합으로 3~64자 입력해 주세요.",
      );
    if (password.length < 12 || password.length > 128)
      return fail("비밀번호는 12~128자로 입력해 주세요.");
    if (password !== $("password-check")?.value)
      return fail("비밀번호가 일치하지 않습니다.");
  }
  signupStep = Math.max(1, Math.min(3, signupStep + delta));
  document
    .querySelectorAll("[data-signup-step]")
    .forEach((panel) =>
      panel.classList.toggle(
        "hidden",
        Number(panel.dataset.signupStep) !== signupStep,
      ),
    );
  document.querySelectorAll("[data-progress]").forEach((step) => {
    step.classList.toggle(
      "active",
      Number(step.dataset.progress) === signupStep,
    );
    step.classList.toggle(
      "complete",
      Number(step.dataset.progress) < signupStep,
    );
  });
  const hints = {
    1: "회원 유형과 기본 정보를 입력해 주세요.",
    2: "로그인에 사용할 아이디와 비밀번호를 설정하세요.",
    3: "프로필 정보를 확인하고 가입을 완료하세요.",
  };
  if ($("signup-step-label"))
    $("signup-step-label").textContent = `${signupStep} / 3 단계`;
  if ($("signup-step-hint"))
    $("signup-step-hint").textContent = hints[signupStep];
  $("signup-error")?.replaceChildren();
}
function openModal(content) {
  $("form-modal").innerHTML = content;
  $("form-modal").showModal();
  bind();
}
function action(name, e, el) {
  if (name === "profile") {
    $("profile-popover")?.classList.toggle("hidden");
    return;
  }
  if (name === "edit-comment") {
    const block = el.closest(".comment"),
      form = block?.querySelector(".comment-edit-form");
    form?.classList.remove("hidden");
    block?.querySelector(".comment-text")?.classList.add("hidden");
    form?.querySelector("textarea")?.focus();
    return;
  }
  if (name === "cancel-comment-edit") {
    const block = el.closest(".comment");
    block?.querySelector(".comment-edit-form")?.classList.add("hidden");
    block?.querySelector(".comment-text")?.classList.remove("hidden");
    return;
  }
  if (name === "remove-message-file") {
    $("message-file").value = "";
    $("message-file-preview")?.classList.add("hidden");
    toast("첨부 파일을 취소했습니다.");
    return;
  }
  if (name === "signup-next") {
    moveSignupStep(1);
    return;
  }
  if (name === "signup-back") {
    moveSignupStep(-1);
    return;
  }
  if (name === "write-post") {
    if (!user) {
      go("login");
      return;
    }
    if (user.role !== "instructor") {
      toast("프로그램 등록은 강사 계정에서 이용할 수 있습니다.");
      return;
    }
    editingProgram = null;
    go("program");
    return;
  }
  if (name === "new-program") {
    if (user?.role !== "instructor") {
      toast("강사 계정만 프로그램을 등록할 수 있습니다.");
      return;
    }
    editingProgram = null;
    go("program");
    return;
  }
  if (name === "cancel-program") {
    editingProgram = null;
    go("programs");
    return;
  }
  if (name === "edit-program-post") {
    editingProgram = Number(selectedPost);
    go("program");
    return;
  }
  if (name === "review") {
    if (!user) {
      go("login");
      return;
    }
    if (!programs.length) {
      toast("리뷰를 작성할 등록 프로그램이 없습니다.");
      return;
    }
    editingReview = null;
    window.currentRating = 5;
    return openModal(reviewModal());
  }
  if (name === "reply") {
    if (!user) {
      toast("답글 작성은 로그인 후 이용할 수 있습니다.");
      go("login");
      return;
    }
    el.closest(".comment")
      ?.querySelector(".reply-compose")
      ?.classList.toggle("hidden");
    return;
  }
  if (name === "require-login") {
    toast("댓글을 작성하려면 로그인해 주세요.");
    go("login");
    return;
  }
  if (["search-teachers", "filter-teachers"].includes(name))
    return applySearch("teacher");
  if (name === "close-modal") $("form-modal").close();
  return remoteAction(name, el);
}
async function submit(form) {
  const kind = form.dataset.form;
  const val = (id) => $(id)?.value.trim() || "";
  if (kind === "quick-search") {
    currentPage = 1;
    sessionStorage.setItem(
      "teacherpick-proto-v4:program-query",
      form.querySelector("input").value.trim().toLowerCase(),
    );
    sessionStorage.setItem("teacherpick-proto-v4:catalog-mode", "programs");
    go("community");
    return;
  }
  if (kind === "program-search") return applySearch("program");
  return remoteSubmit(form, kind, val);
}
function showAccount(index) {
  const account = adminAccountRows[index];
  if (!account) return;
  confirmAction = null;
  $("form-modal").innerHTML =
    `<div class="modal-card"><header><div><span class="eyebrow">계정 상세</span><h2>계정 상세 정보</h2></div><button class="close-button" data-action="close-modal">×</button></header><div class="account-detail-grid"><b>이름</b><span>${esc(account.name)}</span><b>유형</b><span>${account.role === "teacher" ? "교사" : "강사"}</span><b>이메일</b><span>${esc(account.email)}</span><b>학교·기관</b><span>${esc(account.school || "미등록")}</span><b>상태</b><span><i class="status-pill">활성</i></span><b>가입일</b><span>${esc(new Date(account.createdAt || Date.now()).toLocaleDateString("ko-KR"))}</span></div><div class="form-actions"><button class="danger-button" data-delete-account="${index}">계정 삭제</button><span></span><button class="secondary-button" data-action="close-modal">닫기</button></div></div>`;
  $("form-modal").showModal();
  bind();
}
window.addEventListener("hashchange", render);
$("confirm-cancel").addEventListener("click", () => {
  $("confirm-modal").close();
  confirmAction = null;
});
$("confirm-yes").addEventListener("click", () => {
  const action = confirmAction;
  confirmAction = null;
  $("confirm-modal").close();
  if (action) guard(action);
});
start();
