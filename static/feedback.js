async function submitFeedback(form, kind, val) {
  switch (kind) {
    case "review": {
      const row = editingReview === null ? null : reviews[editingReview];
      await request(
        "/posts/" +
          (row?.programId || val("review-program")) +
          "/reviews" +
          (row ? "/" + row.id : ""),
        row ? "PATCH" : "POST",
        { body: val("review-text"), rating: window.currentRating || 5 },
      );
      $("form-modal").close();
      editingReview = null;
      break;
    }
    case "comment": {
      const body = val("comment-input"),
        path = postPath();
      if (!body) throw Error("댓글을 입력해 주세요.");
      if (commentRating) {
        await request(path + "/reviews", "POST", {
          body,
          rating: commentRating,
        });
        commentRating = 0;
        form.dataset.reviewSaved = "true";
        form.querySelector(".comment-rating-control").textContent =
          "평점 저장 완료";
      }
      try {
        await request(path + "/comments", "POST", { body });
      } catch (e) {
        if (form.dataset.reviewSaved)
          throw Error("평점은 저장됐습니다. 댓글만 다시 등록해 주세요.");
        throw e;
      }
      break;
    }
    case "edit-comment":
    case "reply": {
      const id = Number(form.querySelector("[type=hidden]").value),
        reply = kind === "reply";
      await request(
        postPath() + "/comments" + (reply ? "" : "/" + id),
        reply ? "POST" : "PATCH",
        reply
          ? {
              body: form.querySelector(".reply-input").value.trim(),
              parent_id: id,
            }
          : { body: form.querySelector("textarea").value.trim() },
      );
      break;
    }
  }
  await render();
}
