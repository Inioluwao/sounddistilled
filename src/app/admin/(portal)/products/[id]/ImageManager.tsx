"use client";

import { shrinkImage } from "./shrink-image";
import { upload as uploadWithToken, uploadPresigned } from "@vercel/blob/client";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  attachUploadedImages,
  deleteProductImage,
  reorderProductImages,
  updateImageAlt,
  uploadProductImages,
  type ImageActionResult,
} from "../actions";

type Img = { id: string; url: string; alt: string };

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};
const MAX_BYTES = 10 * 1024 * 1024;

/** Upload photos from the browser straight to Vercel Blob, then link them to the product. */
async function uploadDirect(productId: string, files: File[], mode: "token" | "presigned"): Promise<ImageActionResult> {
  const uploadToBlob = mode === "token" ? uploadWithToken : uploadPresigned;
  const problems: string[] = [];
  const uploaded: { url: string; pathname: string }[] = [];
  for (const file of files) {
    const ext = EXT_BY_TYPE[file.type];
    if (!ext) {
      problems.push(`"${file.name}" is not a JPG, PNG, WebP, GIF or AVIF image.`);
      continue;
    }
    if (file.size > MAX_BYTES) {
      problems.push(`"${file.name}" is larger than 10 MB.`);
      continue;
    }
    try {
      const blob = await uploadToBlob(`products/${productId}/${crypto.randomUUID()}.${ext}`, file, {
        access: "public",
        handleUploadUrl: "/api/admin/blob-upload",
        contentType: file.type,
      });
      uploaded.push({ url: blob.url, pathname: blob.pathname });
    } catch {
      problems.push(`"${file.name}" couldn't be uploaded. Check your connection and try again.`);
    }
  }
  if (uploaded.length) {
    const result = await attachUploadedImages(productId, uploaded);
    problems.push(...(result.problems ?? []));
  }
  return { ok: problems.length === 0, problems };
}

export function ImageManager({
  productId,
  productName,
  images,
  uploadMode,
}: {
  productId: string;
  productName: string;
  images: Img[];
  /** "token" or "presigned" on Vercel: photos go straight from the browser to Vercel Blob. */
  uploadMode: "token" | "presigned" | "server";
}) {
  const [items, setItems] = useState(images);
  const [announcement, setAnnouncement] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Keep in step with the server after each action refreshes the page.
  useEffect(() => setItems(images), [images]);

  const run = (work: () => Promise<ImageActionResult>, done: string) =>
    startTransition(async () => {
      const result = await work();
      setProblems(result.problems ?? []);
      setAnnouncement(result.ok ? done : "Something went wrong. See the message above the photos.");
    });

  const saveOrder = (next: Img[], done: string) => {
    setItems(next);
    run(() => reorderProductImages(productId, next.map((i) => i.id)), done);
  };

  const move = (index: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(to, 0, moved);
    saveOrder(next, to === 0 ? "Set as main photo." : `Moved to position ${to + 1} of ${next.length}.`);
  };

  const upload = (files: FileList | File[]) => {
    const picked = Array.from(files);
    if (!picked.length) return;
    run(async () => {
      // Large phone photos are made smaller first (see shrink-image.ts).
      const list = await Promise.all(picked.map(shrinkImage));
      let result: ImageActionResult;
      if (uploadMode !== "server") {
        result = await uploadDirect(productId, list, uploadMode);
      } else {
        const data = new FormData();
        list.forEach((f) => data.append("images", f));
        result = await uploadProductImages(productId, data);
      }
      if (fileInput.current) fileInput.current.value = "";
      return result;
    }, `${picked.length} photo${picked.length === 1 ? "" : "s"} uploaded.`);
  };

  return (
    <div>
      <p className="visually-hidden" aria-live="polite">
        {pending ? "Saving…" : announcement}
      </p>
      {problems.length > 0 && (
        <div className="notice notice-error" role="alert">
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      {items.length === 0 ? (
        <p className="muted">No photos yet. Add some below; the first one becomes the main photo.</p>
      ) : (
        <>
          <p className="card-note">
            The first photo is the main one shown in the shop. Drag photos to reorder them, or use the buttons.
          </p>
          <ol className="image-list" aria-label="Product photos in display order">
            {items.map((img, index) => (
              <li
                key={img.id}
                className={[
                  "image-item",
                  index === 0 ? "is-main" : "",
                  dragId === img.id ? "is-dragging" : "",
                  overId === img.id && dragId !== img.id ? "is-over" : "",
                ].join(" ")}
                draggable
                onDragStart={(e) => {
                  setDragId(img.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault();
                  setOverId(img.id);
                }}
                onDragLeave={() => setOverId((cur) => (cur === img.id ? null : cur))}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = items.findIndex((i) => i.id === dragId);
                  setDragId(null);
                  setOverId(null);
                  if (from >= 0 && from !== index) move(from, index);
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setOverId(null);
                }}
              >
                <img src={img.url} alt={img.alt || `${productName}, photo ${index + 1}`} loading="lazy" />
                <span className="position">
                  {index === 0 ? <span className="main-tag">Main photo</span> : `Photo ${index + 1}`}
                </span>
                <div className="actions">
                  <button
                    type="button"
                    className="btn-small"
                    onClick={() => move(index, index - 1)}
                    disabled={index === 0 || pending}
                    aria-label={`Move photo ${index + 1} earlier`}
                  >
                    ← Earlier
                  </button>
                  <button
                    type="button"
                    className="btn-small"
                    onClick={() => move(index, index + 1)}
                    disabled={index === items.length - 1 || pending}
                    aria-label={`Move photo ${index + 1} later`}
                  >
                    Later →
                  </button>
                </div>
                {index !== 0 && (
                  <button type="button" className="btn-small" onClick={() => move(index, 0)} disabled={pending}>
                    Make main photo
                  </button>
                )}
                <AltEditor
                  key={`${img.id}-${img.alt}`}
                  id={img.id}
                  index={index}
                  value={img.alt}
                  disabled={pending}
                  onSave={(alt) => run(() => updateImageAlt(productId, img.id, alt), "Description saved.")}
                />
                <button
                  type="button"
                  className="btn btn-danger btn-small"
                  disabled={pending}
                  onClick={() => {
                    if (!window.confirm(`Remove photo ${index + 1}? This can't be undone.`)) return;
                    setItems(items.filter((i) => i.id !== img.id));
                    run(() => deleteProductImage(productId, img.id), "Photo removed.");
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ol>
        </>
      )}

      <div
        className={`dropzone${dropActive ? " is-over" : ""}`}
        onDragOver={(e) => {
          if (dragId) return;
          e.preventDefault();
          setDropActive(true);
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={(e) => {
          if (dragId) return;
          e.preventDefault();
          setDropActive(false);
          upload(e.dataTransfer.files);
        }}
      >
        <label htmlFor="add-images">
          Add photos <span className="hint">Drop files here or choose them. JPG, PNG or WebP, up to 10 MB each. Big photos are made smaller automatically.</span>
        </label>
        <input
          ref={fileInput}
          id="add-images"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          multiple
          disabled={pending}
          onChange={(e) => e.target.files && upload(e.target.files)}
        />
        {pending && <p className="muted">Saving…</p>}
      </div>
    </div>
  );
}

function AltEditor({
  id,
  index,
  value,
  disabled,
  onSave,
}: {
  id: string;
  index: number;
  value: string;
  disabled: boolean;
  onSave: (alt: string) => void;
}) {
  const [text, setText] = useState(value);
  const changed = text.trim() !== value.trim();
  return (
    <div>
      <label htmlFor={`alt-${id}`} style={{ fontSize: "0.85rem" }}>
        Photo description <span className="hint">Helps blind shoppers and search engines, e.g. "Front view, black grille".</span>
      </label>
      <input id={`alt-${id}`} type="text" value={text} onChange={(e) => setText(e.target.value)} />
      {changed && (
        <button type="button" className="btn-small" style={{ marginTop: 6 }} disabled={disabled} onClick={() => onSave(text)}>
          Save description for photo {index + 1}
        </button>
      )}
    </div>
  );
}
