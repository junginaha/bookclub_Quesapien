export const reviewPhotoTypes = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif",
} as const;

export const reviewVideoTypes = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
} as const;

export const reviewDocumentTypes = { "application/pdf": "pdf" } as const;

export const reviewAttachmentLimits = { photo: 10 * 1024 * 1024, video: 50 * 1024 * 1024, document: 10 * 1024 * 1024 };
