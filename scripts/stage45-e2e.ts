import { config as loadEnv } from "dotenv";
import { ArticleStatus, PrismaClient } from "@prisma/client";

loadEnv({ path: ".env" });
loadEnv({ path: ".env.local", override: true });

const prisma = new PrismaClient();
const baseUrl = "http://localhost:3000";

function assert(condition: unknown, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

async function fetchText(path: string, cookie?: string) {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: cookie ? { cookie } : undefined,
    redirect: "manual"
  });
  const text = await response.text();
  return { response, text };
}

function actionNameFromForm(formHtml: string) {
  const match = formHtml.match(/name="(\$ACTION_ID_[^"]+)"/);
  if (!match?.[1]) {
    throw new Error("Missing server action hidden input");
  }
  return match[1];
}

function findForm(html: string, predicate: (form: string) => boolean) {
  const forms = html.match(/<form[\s\S]*?<\/form>/g) || [];
  const form = forms.find(predicate);
  if (!form) {
    throw new Error("Expected form not found");
  }
  return form;
}

async function submitForm(path: string, cookie: string, form: FormData) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { cookie },
    body: form,
    redirect: "manual"
  });
}

async function login() {
  const { text } = await fetchText("/admin/login");
  const actionName = actionNameFromForm(text);
  const form = new FormData();
  form.set(actionName, "");
  form.set("next", "/admin/articles");
  form.set("password", process.env.ADMIN_PASSWORD || "");

  const response = await fetch(`${baseUrl}/admin/login`, {
    method: "POST",
    body: form,
    redirect: "manual"
  });
  const setCookie = response.headers.get("set-cookie") || "";
  const cookie = setCookie.split(";")[0] || "";

  assert(response.status === 303, "Login did not redirect after success");
  assert(cookie.includes("sha_ai_admin_session="), "Admin cookie not set");
  return cookie;
}

async function submitNamedAction(
  articleId: number,
  cookie: string,
  buttonText: string
) {
  const { text } = await fetchText(`/admin/articles/${articleId}`, cookie);
  const formHtml = findForm(text, (form) =>
    new RegExp(`>${buttonText}<`).test(form)
  );
  const actionName = actionNameFromForm(formHtml);
  const form = new FormData();
  form.set(actionName, "");
  form.set("id", String(articleId));
  const response = await submitForm(`/admin/articles/${articleId}`, cookie, form);
  assert(response.status === 303, `${buttonText} action did not redirect`);
}

async function main() {
  const aiTools = await prisma.category.findUniqueOrThrow({
    where: { slug: "ai-tools" }
  });
  const publishedArticle = await prisma.article.findUniqueOrThrow({
    where: { originalUrl: "https://example.com/stage45-ai-tools" }
  });
  const platformArticle = await prisma.article.findUniqueOrThrow({
    where: { originalUrl: "https://example.com/stage45-platform-rules" }
  });
  const workflowArticle = await prisma.article.findUniqueOrThrow({
    where: { originalUrl: "https://example.com/stage45-pending-case" }
  });

  const home = await fetchText("/");
  assert(home.response.status === 200, "Home did not return 200");
  assert(home.text.includes(publishedArticle.title), "Home missing published article");
  assert(home.text.includes(platformArticle.title), "Home missing second published article");
  assert(!home.text.includes(workflowArticle.title), "Home showed non-public article");

  const list = await fetchText("/articles");
  assert(list.response.status === 200, "Article list did not return 200");
  assert(list.text.includes(publishedArticle.title), "List missing published article");
  assert(!list.text.includes(workflowArticle.title), "List showed non-public article");

  const search = await fetchText("/articles?q=TikTok");
  assert(search.text.includes(platformArticle.title), "Search missing TikTok article");
  assert(!search.text.includes(publishedArticle.title), "Search leaked unrelated article");

  const category = await fetchText("/articles?category=ai-tools");
  assert(category.text.includes(publishedArticle.title), "Category missing AI tools article");
  assert(!category.text.includes(platformArticle.title), "Category leaked platform article");

  const tag = await fetchText("/articles?tag=tiktok-shop");
  assert(tag.text.includes(platformArticle.title), "Tag filter missing TikTok article");

  const detail = await fetchText(`/articles/${publishedArticle.id}-${publishedArticle.slug}`);
  assert(detail.response.status === 200, "Detail did not return 200");
  assert(detail.text.includes("原始来源为准"), "Detail missing disclaimer");
  assert(detail.text.includes(publishedArticle.originalUrl), "Detail missing original URL");

  const cookie = await login();
  const adminList = await fetchText("/admin/articles", cookie);
  assert(adminList.response.status === 200, "Admin list did not return 200");
  assert(adminList.text.includes(workflowArticle.title), "Admin list missing workflow article");

  const editPage = await fetchText(`/admin/articles/${publishedArticle.id}`, cookie);
  const editFormHtml = findForm(editPage.text, (form) => form.includes('name="title"'));
  const editActionName = actionNameFromForm(editFormHtml);
  const editedTitle = "Stage 4.5 edited article title";
  const editForm = new FormData();
  editForm.set(editActionName, "");
  editForm.set("id", String(publishedArticle.id));
  editForm.set("title", editedTitle);
  editForm.set("summary", "Stage 4.5 admin save verification summary.");
  editForm.set("content", "Stage 4.5 admin save verification content.");
  editForm.set("categoryId", String(aiTools.id));
  editForm.set("tags", "AI工具, stage45-e2e");
  editForm.set("isFeatured", "on");
  editForm.set("isImportant", "on");
  const editResponse = await submitForm(
    `/admin/articles/${publishedArticle.id}`,
    cookie,
    editForm
  );
  assert(editResponse.status === 303, "Edit save did not redirect");

  const editedArticle = await prisma.article.findUniqueOrThrow({
    where: { id: publishedArticle.id },
    include: { articleTags: { include: { tag: true } } }
  });
  assert(editedArticle.title === editedTitle, "Edited title was not saved");
  assert(editedArticle.isFeatured, "Featured flag was not saved");
  assert(editedArticle.isImportant, "Important flag was not saved");
  assert(
    editedArticle.articleTags.some((item) => item.tag.name === "stage45-e2e"),
    "Edited tags were not saved"
  );

  await submitNamedAction(workflowArticle.id, cookie, "发布");
  const afterPublish = await prisma.article.findUniqueOrThrow({
    where: { id: workflowArticle.id }
  });
  assert(afterPublish.status === ArticleStatus.PUBLISHED, "Publish did not set PUBLISHED");
  const visibleAfterPublish = await fetchText("/articles?q=待审核案例");
  assert(
    visibleAfterPublish.text.includes(workflowArticle.title),
    "Published article did not appear on frontend"
  );

  await submitNamedAction(workflowArticle.id, cookie, "取消发布");
  const afterUnpublish = await prisma.article.findUniqueOrThrow({
    where: { id: workflowArticle.id }
  });
  assert(
    afterUnpublish.status === ArticleStatus.PENDING_REVIEW,
    "Unpublish did not set PENDING_REVIEW"
  );
  const hiddenAfterUnpublish = await fetchText("/articles?q=待审核案例");
  assert(
    !hiddenAfterUnpublish.text.includes(workflowArticle.title),
    "Unpublished article still appeared on frontend"
  );

  await submitNamedAction(workflowArticle.id, cookie, "软删除");
  const afterDelete = await prisma.article.findUniqueOrThrow({
    where: { id: workflowArticle.id }
  });
  assert(afterDelete.status === ArticleStatus.DELETED, "Soft delete did not set DELETED");
  assert(afterDelete.deletedAt, "Soft delete did not set deletedAt");
  const hiddenAfterDelete = await fetchText("/articles?q=待审核案例");
  assert(
    !hiddenAfterDelete.text.includes(workflowArticle.title),
    "Deleted article appeared on frontend"
  );

  console.log(
    JSON.stringify(
      {
        ok: true,
        verified: [
          "home",
          "article list",
          "search",
          "category filter",
          "tag filter",
          "article detail",
          "admin login",
          "admin list",
          "admin edit save",
          "publish",
          "unpublish",
          "soft delete",
          "frontend only published and not deleted"
        ]
      },
      null,
      2
    )
  );
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
