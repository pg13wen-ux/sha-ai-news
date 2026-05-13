"use server";

import { ArticleStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { parseTagNames, tagSlug } from "@/lib/tags";

function parseArticleId(formData: FormData) {
  const id = Number.parseInt(String(formData.get("id") || ""), 10);

  if (!Number.isFinite(id) || id <= 0) {
    throw new Error("Invalid article id");
  }

  return id;
}

function normalizeCategoryId(formData: FormData) {
  const rawCategoryId = String(formData.get("categoryId") || "");
  if (!rawCategoryId) {
    return null;
  }

  const categoryId = Number.parseInt(rawCategoryId, 10);
  return Number.isFinite(categoryId) && categoryId > 0 ? categoryId : null;
}

async function replaceArticleTags(articleId: number, tagInput: string) {
  const tagNames = parseTagNames(tagInput);

  await prisma.articleTag.deleteMany({
    where: { articleId }
  });

  for (const name of tagNames) {
    const tag = await prisma.tag.upsert({
      where: { slug: tagSlug(name) },
      update: { name },
      create: {
        name,
        slug: tagSlug(name)
      }
    });

    await prisma.articleTag.create({
      data: {
        articleId,
        tagId: tag.id
      }
    });
  }
}

export async function updateArticle(formData: FormData) {
  await requireAdmin();

  const id = parseArticleId(formData);
  const title = String(formData.get("title") || "").trim();
  const summary = String(formData.get("summary") || "").trim();
  const content = String(formData.get("content") || "").trim();
  const tagInput = String(formData.get("tags") || "");

  if (!title || !summary || !content) {
    redirect(`/admin/articles/${id}?error=missing-fields`);
  }

  await prisma.$transaction(async (tx) => {
    await tx.article.update({
      where: { id },
      data: {
        title,
        summary,
        content,
        categoryId: normalizeCategoryId(formData),
        isFeatured: formData.get("isFeatured") === "on",
        isImportant: formData.get("isImportant") === "on"
      }
    });

    const tagNames = parseTagNames(tagInput);
    await tx.articleTag.deleteMany({ where: { articleId: id } });

    for (const name of tagNames) {
      const slug = tagSlug(name);
      const existingTag = await tx.tag.findFirst({
        where: {
          OR: [{ name }, { slug }]
        }
      });
      const tag = existingTag
        ? await tx.tag.update({
            where: { id: existingTag.id },
            data: { name, slug }
          })
        : await tx.tag.create({
            data: { name, slug }
          });

      await tx.articleTag.create({
        data: {
          articleId: id,
          tagId: tag.id
        }
      });
    }
  });

  revalidatePath("/admin/articles");
  revalidatePath(`/admin/articles/${id}`);
  redirect(`/admin/articles/${id}?saved=1`);
}

export async function publishArticle(formData: FormData) {
  await requireAdmin();

  const id = parseArticleId(formData);
  await prisma.article.update({
    where: { id },
    data: {
      status: ArticleStatus.PUBLISHED,
      deletedAt: null,
      publishedAt: new Date()
    }
  });

  revalidatePath("/admin/articles");
  revalidatePath(`/admin/articles/${id}`);
  redirect(`/admin/articles/${id}?saved=published`);
}

export async function unpublishArticle(formData: FormData) {
  await requireAdmin();

  const id = parseArticleId(formData);
  await prisma.article.update({
    where: { id },
    data: {
      status: ArticleStatus.PENDING_REVIEW,
      publishedAt: null
    }
  });

  revalidatePath("/admin/articles");
  revalidatePath(`/admin/articles/${id}`);
  redirect(`/admin/articles/${id}?saved=unpublished`);
}

export async function softDeleteArticle(formData: FormData) {
  await requireAdmin();

  const id = parseArticleId(formData);
  await prisma.article.update({
    where: { id },
    data: {
      status: ArticleStatus.DELETED,
      deletedAt: new Date(),
      publishedAt: null
    }
  });

  revalidatePath("/admin/articles");
  revalidatePath(`/admin/articles/${id}`);
  redirect("/admin/articles?deleted=1");
}
