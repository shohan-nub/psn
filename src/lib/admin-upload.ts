export interface UploadProgressEvent {
  loaded: number;
  total: number;
  percent: number;
}

export interface UploadRequestResult {
  ok: boolean;
  status: number;
  data: Record<string, unknown>;
  error?: string;
}

/**
 * Streams a single file via XMLHttpRequest multipart/form-data so the browser
 * emits real upload progress events without loading blobs into JS memory.
 */
export function uploadFileWithProgress(
  url: string,
  file: File,
  onProgress?: (event: UploadProgressEvent) => void,
): Promise<UploadRequestResult> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.withCredentials = true;

    xhr.upload.onprogress = (ev) => {
      if (!onProgress) return;
      const total = ev.lengthComputable && ev.total > 0 ? ev.total : file.size;
      const percent =
        total > 0 ? Math.min(100, Math.round((ev.loaded / total) * 100)) : 0;
      onProgress({ loaded: ev.loaded, total, percent });
    };

    xhr.onload = () => {
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(xhr.responseText || "{}") as Record<
          string,
          unknown
        >;
      } catch {
        parsed = {};
      }
      const ok = xhr.status >= 200 && xhr.status < 300;
      resolve({
        ok,
        status: xhr.status,
        data: parsed,
        error: ok
          ? undefined
          : typeof parsed.error === "string"
            ? parsed.error
            : `Upload failed (HTTP ${xhr.status}).`,
      });
    };

    xhr.onerror = () => {
      resolve({
        ok: false,
        status: 0,
        data: {},
        error: "Network error while uploading file.",
      });
    };

    xhr.onabort = () => {
      resolve({
        ok: false,
        status: 0,
        data: {},
        error: "Upload was cancelled.",
      });
    };

    const formData = new FormData();
    formData.append("file", file, file.name);
    xhr.send(formData);
  });
}
