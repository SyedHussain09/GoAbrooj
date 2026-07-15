"use client";

import { useRef, useState } from "react";
import { FileUp, ShieldCheck } from "lucide-react";

import { createClient } from "@/lib/supabase/client";

type UploadState =
  | { status: "idle"; message: string }
  | { status: "working"; message: string }
  | { status: "error" | "success"; message: string };

interface UploadIntentResponse {
  bucket: string;
  path: string;
  token: string;
}

export function PrivateDocumentUpload({ maxBytes }: { maxBytes: number }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<UploadState>({
    status: "idle",
    message: "",
  });

  async function uploadSelectedFile() {
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setState({ status: "error", message: "Choose a file first." });
      return;
    }
    if (file.size < 1 || file.size > maxBytes) {
      setState({
        status: "error",
        message: `Choose a non-empty file up to ${Math.floor(maxBytes / 1_048_576)} MiB.`,
      });
      return;
    }

    setState({ status: "working", message: "Reserving a private upload…" });
    try {
      const response = await fetch("/api/storage/upload-intent", {
        method: "POST",
        cache: "no-store",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          contentType: file.type,
          sizeBytes: file.size,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const safeMessage =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "object" &&
          payload.error !== null &&
          "message" in payload.error &&
          typeof payload.error.message === "string"
            ? payload.error.message
            : "A private upload could not be started.";
        setState({ status: "error", message: safeMessage });
        return;
      }

      const intent = payload as UploadIntentResponse;
      if (!intent.bucket || !intent.path || !intent.token) {
        setState({
          status: "error",
          message: "The upload capability was incomplete.",
        });
        return;
      }
      const supabase = createClient();
      if (!supabase) {
        setState({
          status: "error",
          message: "Private storage is not configured.",
        });
        return;
      }
      setState({
        status: "working",
        message: "Uploading to private quarantine…",
      });
      const { error } = await supabase.storage
        .from(intent.bucket)
        .uploadToSignedUrl(intent.path, intent.token, file, {
          cacheControl: "0",
          contentType: file.type,
          upsert: false,
        });
      if (error) {
        setState({
          status: "error",
          message: "The private upload did not complete.",
        });
        return;
      }
      if (inputRef.current) inputRef.current.value = "";
      setState({
        status: "success",
        message:
          "Uploaded to private quarantine. It is not verified or used until scanning and review are available.",
      });
    } catch {
      setState({
        status: "error",
        message: "Private storage is temporarily unavailable.",
      });
    }
  }

  return (
    <section
      className="settings-card private-upload-card"
      aria-labelledby="private-upload-title"
    >
      <div className="settings-card-heading">
        <ShieldCheck aria-hidden="true" />
        <div>
          <h2 id="private-upload-title">Private evidence upload</h2>
          <p>
            Files enter a private quarantine bucket under your account path.
          </p>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.png,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg"
      />
      <button
        className="button button-primary"
        type="button"
        onClick={uploadSelectedFile}
        disabled={state.status === "working"}
      >
        <FileUp size={17} aria-hidden="true" />
        {state.status === "working" ? "Working securely…" : "Upload privately"}
      </button>
      <small>
        PDF, DOCX, PNG, or JPEG; up to {Math.floor(maxBytes / 1_048_576)} MiB.
      </small>
      {state.message && (
        <p
          className={`form-message form-message-${state.status}`}
          role="status"
        >
          {state.message}
        </p>
      )}
    </section>
  );
}
