function clearLogin() {
  generation++;
  disconnect();
  setSession(null);
  user = null;
  admin = false;
  roomId = null;
  editingProgram = editingReview = recovery = null;
  people = [];
  programs = [];
  reviews = [];
  comments = {};
  instructors = [];
  conversations = [];
  auditLogs = [];
  adminAccountRows = [];
  unreadTotal = 0;
  $("form-modal").close();
  $("form-modal").replaceChildren();
  $("confirm-modal").close();
  confirmAction = null;
}
async function login(username, password, isAdmin = false) {
  const r = await request((isAdmin ? "/admin" : "") + "/auth/login", "POST", {
    username,
    password,
  });
  clearLogin();
  setSession({ token: r.access_token, admin: isAdmin });
  admin = isAdmin;
  if (!admin) user = accountRow(r.account);
  go(admin ? "admin-accounts" : "home");
}
async function start() {
  if (session) {
    try {
      const me = await request(session.admin ? "/admin/auth/me" : "/auth/me");
      admin = me.role === "admin";
      if (!admin) user = accountRow(me);
    } catch (e) {
      if (session) return showFailure(e, start);
    }
  }
  await render();
}
async function submitAccount(kind, val) {
  const email = val("email-input"),
    password = $("password-input")?.value,
    password_confirmation = $("password-check")?.value;
  switch (kind) {
    default:
      throw Error("지원되지 않는 요청입니다.");
    case "admin-login":
    case "login":
      return login(
        val("login-id"),
        $("login-password").value,
        kind === "admin-login",
      );
    case "signup": {
      if (signupStep < 3) return moveSignupStep(1);
      const role = val("signup-role"),
        username = val("id-input");
      if (!val("school-input") || !$("signup-terms").checked)
        throw Error("학교·기관과 약관 동의를 확인해 주세요.");
      const data = {
        role,
        username,
        email,
        password,
        password_confirmation,
        name: val("name-input"),
        organization: val("school-input"),
        phone: val("phone-input") || null,
      };
      if (role === "instructor") {
        if (!val("signup-subject") || !val("signup-category"))
          throw Error("강의 분야와 주요 분야를 입력해 주세요.");
        data.profile = {
          specialty: val("signup-subject"),
          category: val("signup-category"),
          kind: val("signup-instructor-type"),
          skills: val("signup-skills") || null,
          bio: val("signup-about") || null,
          audience: val("signup-audience") || null,
          distance_km:
            val("signup-distance") === ""
              ? null
              : Number(val("signup-distance")),
        };
      }
      await request("/auth/register", "POST", data);
      try {
        await login(username, password);
      } catch {
        toast("가입이 완료되었습니다. 로그인해 주세요.");
        go("login");
      }
      return;
    }
    case "forgot": {
      const result = await request("/auth/password-reset/verify", "POST", {
        email,
        code: val("verify-code"),
      });
      recovery = { email, ticket: result.ticket };
      go("reset-password");
      return;
    }
    case "reset-password":
      if (password !== password_confirmation)
        throw Error("비밀번호가 일치하지 않습니다.");
      await request("/auth/password-reset/confirm", "POST", {
        ...recovery,
        password,
        password_confirmation,
      });
      clearLogin();
      toast("비밀번호를 변경했습니다.");
      go("login");
      return;
    case "account":
      user = accountRow(
        await request("/auth/me", "PATCH", {
          name: val("account-name"),
          email: val("account-email"),
          organization: val("account-school") || null,
          phone: val("account-phone") || null,
          current_password: $("account-password").value || null,
        }),
      );
      toast("정보를 저장했습니다.");
      break;
  }
  await render();
}
