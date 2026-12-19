// ==UserScript==
// @name         CrawFlow学习通题目导出
// @namespace    CramFlow
// @version      1.0.0
// @description  将作业、考试回顾页中的题目本地导出为 CramFlow JSON
// @match        *://*.chaoxing.com/mooc2/work/view*
// @match        *://*.chaoxing.com/mooc-ans/mooc2/work/view*
// @match        *://*.chaoxing.com/exam-ans/exam/test/reVersionPaperMarkContentNew*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(() => {
  "use strict";
  const types = {
    单选: "single",
    单项选择: "single",
    多选: "multiple",
    多项选择: "multiple",
    判断: "truefalse",
    填空: "blank",
    简答: "essay",
    论述: "essay",
    问答: "essay",
  };
  const visible = (el) =>
    el &&
    !el.closest("[hidden]") &&
    (el.checkVisibility?.({
      visibilityProperty: true,
      opacityProperty: true,
    }) ??
      true);
  const text = (el) => (visible(el) ? el.innerText.trim() : "");
  const all = (root, selector) =>
    [...root.querySelectorAll(selector)].filter(visible);

  function reviewItems() {
    if (
      !/^\/(?:((mooc-ans\/)?mooc2\/work\/view)|exam-ans\/exam\/test\/reVersionPaperMarkContentNew)\/?$/.test(
        location.pathname,
      )
    )
      return [];
    const items = all(document, ".questionLi");
    const controls =
      "textarea:enabled:not([readonly]), input[type=radio]:enabled, input[type=checkbox]:enabled, [contenteditable=true]";
    if (items.some((item) => all(item, controls).length)) return [];
    if (
      all(document, "button,a,input[type=submit]").some((el) =>
        /^(提交作业|交卷|提交试卷|暂存|继续答题)$/.test(text(el) || el.value),
      )
    )
      return [];
    return items.some((item) => all(item, ".mark_answer").length) ? items : [];
  }

  function readAnswer(box, official) {
    const selector = official ? ".rightAnswerContent" : ".stuAnswerContent";
    const fill = official
      ? ".mark_fill.colorGreen dd"
      : ".mark_fill.colorDeep dd";
    for (const query of [selector, fill]) {
      const parts = all(box, query).map(text).filter(Boolean);
      if (parts.length) return parts.join("\n");
    }
    const key = text(box.querySelector(".mark_key") || box);
    const label = official ? /(?:正确|参考)答案\s*[:：]/ : /我的答案\s*[:：]/;
    const labeled = key.split(label)[1];
    return (
      labeled
        ?.split(/(?:我的答案|正确答案|参考答案|得分|答案解析|解析)\s*[:：]/)[0]
        .trim() || ""
    );
  }

  function parse(item) {
    const box = item.querySelector(".mark_answer");
    const heading = item.querySelector(".mark_name");
    if (
      !visible(box) ||
      !visible(heading) ||
      item.querySelector(".mark_read,.mark_matching")
    )
      return;
    const title = text(heading);
    const kind = (
      title +
      " " +
      text(item.closest(".mark_item")?.querySelector(".mark_title"))
    ).match(/(单项选择|多项选择|单选|多选|判断|填空|简答|论述|问答)题/);
    if (!kind) return;
    const type = types[kind[1]];
    const stem =
      text(item.querySelector(".qtContent")) ||
      title
        .replace(/^\s*\d+[.．、]\s*/, "")
        .replace(/^[（(【[][^）)】\]]*题[^）)】\]]*[）)】\]]\s*/, "");
    if (
      !stem ||
      stem.length > 20000 ||
      all(item, ".mark_name img,.mark_letter img,.qtContent img").length
    )
      return;
    const published = readAnswer(box, true);
    const status = published.replace(/[\s。！!．.]/g, "");
    const provisional =
      !status ||
      /^[-—*]+$/.test(status) ||
      /^(?:该题|本题|老师|教师)?(?:(?:正确|参考)?答案)?(?:暂无|暂?[未不](?:公布|公开|显示))(?:(?:正确|参考)?答案)?$/.test(
        status,
      );
    const value = provisional ? readAnswer(box, false) : published;
    if (!value || /^(?:未作答|未答|未填写|暂无|[-—*]+)$/.test(value)) return;
    const question = {
      type,
      stem,
      options: [],
      answer: [value],
      tags: provisional ? ["学习通", "待核对"] : ["学习通"],
    };
    if (type === "single" || type === "multiple") {
      const options = all(item, ".mark_letter li").map(text);
      if (options.length < 2 || options.length > 26) return;
      for (const [index, option] of options.entries()) {
        const prefix = option.match(/^([A-Z])\s*[.．、:：)]\s*/);
        if (prefix && prefix[1].charCodeAt(0) !== 65 + index) return;
        const content = option.slice(prefix?.[0].length || 0).trim();
        if (!content || content.length > 10000) return;
        question.options.push(content);
      }
      const letters = value.toUpperCase().replace(/[\s,，、;；]+/g, "");
      if (
        !/^[A-Z]+$/.test(letters) ||
        [...letters].some((c) => c.charCodeAt(0) - 65 >= options.length)
      )
        return;
      question.answer = [...new Set(letters)].sort();
      if (
        type === "single"
          ? question.answer.length !== 1
          : question.answer.length < 2
      )
        return;
    } else if (type === "truefalse") {
      if (/^(正确|对|√|✔|✓|T|true)$/i.test(value)) question.answer = ["T"];
      else if (/^(错误|错|×|✗|✘|F|false)$/i.test(value))
        question.answer = ["F"];
      else return;
    } else if (type === "blank") {
      question.answer = value
        .split(/\n+|[（(]\d+[）)]/)
        .map((x) => x.trim())
        .filter(Boolean);
    }
    if (
      !question.answer.length ||
      question.answer.length > 100 ||
      question.answer.some((a) => a.length > 20000)
    )
      return;
    return question;
  }

  function extractContext() {
    const safe = (s) =>
      (s || "")
        .replace(/[\\/:*?"<>|\s]+/g, "_")
        .replace(/_+/g, "_")
        .replace(/^_|_$/g, "")
        .slice(0, 60);
    const workName =
      safe(text(document.querySelector(".mark_title"))) || "作业";
    let courseName = "";
    const crumbs = all(document, ".breadcrumb a, .crumb a, .position a");
    if (crumbs.length >= 2) {
      courseName = safe(text(crumbs.at(-2)));
    }
    if (!courseName) {
      // URL 参数兜底
      const search = location.search || "";
      const pairs = search.slice(1).split("&").filter(Boolean);
      const find = (key) => {
        const match = pairs.find((p) => p.startsWith(key + "="));
        return match ? decodeURIComponent(match.slice(key.length + 1)) : "";
      };
      courseName = safe(find("courseName") || find("course"));
    }
    if (!courseName) {
      courseName = safe((document.title || "").split("_")[0]) || "学习通";
    }
    return { courseName, workName };
  }

  function download() {
    const items = reviewItems();
    const questions = items.map(parse).filter(Boolean);
    if (!questions.length)
      return alert(
        "未找到可导出的题目，请打开已提交的作业或考试回顾页，确认题干和答案可见。",
      );
    const json = JSON.stringify(questions, null, 2);
    if (questions.length > 5000 || json.length > 5000000)
      return alert("本页题目超过 CramFlow 单次导入限制。");
    const pending = questions.filter((q) => q.tags.includes("待核对")).length;
    const skipped = items.length - questions.length;
    const summary = [`将导出当前页 ${questions.length} 道题。`];
    if (pending)
      summary.push(
        `其中 ${pending} 道题未显示公布答案，暂用你当时的作答作为正确答案，可能有误。导入后可在题库详情里找到「待核对」标签，调整正确答案。`,
      );
    if (skipped)
      summary.push(
        `跳过 ${skipped} 道题：缺少有效答案、包含图片或格式不支持。`,
      );
    if ((pending || skipped) && !confirm(summary.join("\n\n"))) return;
    const { courseName, workName } = extractContext();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([json], { type: "application/json" }),
    );
    link.download = `${courseName} ${workName}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  function mount() {
    if (!reviewItems().length) return false;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "导出到 CramFlow";
    button.style.cssText =
      "position:fixed;right:24px;bottom:32px;z-index:99999;background:#282722;color:#fffdf5;border:0;border-radius:8px;padding:10px 16px;font:14px sans-serif;cursor:pointer";
    button.addEventListener("click", download);
    document.body.append(button);
    return true;
  }
  if (!mount()) {
    const observer = new MutationObserver(() => {
      if (mount()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 30000);
  }
})();
