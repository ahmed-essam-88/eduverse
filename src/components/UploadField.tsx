"use client";

import { useState } from "react";
import { Upload, Check, Loader2 } from "lucide-react";

export function UploadField({ name, label = "Attach a file", accept, defaultValue = "" }: { name: string; label?: string; accept?: string; defaultValue?: string }) {
  const [url, setUrl] = useState(defaultValue);
  const [status, setStatus] = useState<"idle" | "uploading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function upload(file: File) {
    setStatus("uploading");
    setMessage("");
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setUrl(data.url);
      setStatus("done");
      setMessage(data.name);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Upload failed");
    }
  }

  return (
    <div>
      <label className="label">{label}</label>
      <input type="hidden" name={name} value={url} />
      <div className="flex items-center gap-3">
        <label className="btn-ghost cursor-pointer text-xs">
          {status === "uploading" ? <Loader2 className="h-4 w-4 animate-spin" /> : status === "done" ? <Check className="h-4 w-4 text-emerald-600" /> : <Upload className="h-4 w-4" />}
          {status === "done" ? "Replace file" : "Choose file"}
          <input
            type="file"
            className="hidden"
            accept={accept}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
            }}
          />
        </label>
        <span className={`truncate text-xs ${status === "error" ? "text-red-600" : "text-slate-500"}`}>{message || "Max 25 MB"}</span>
      </div>
    </div>
  );
}
