import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Image } from "@/components/ui/image";
import { Button } from "@/components/ui/button";

export default function PhotoField({ value, onChange, label = "Photo" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const result = await base44.integrations.Core.UploadPublicFile({ file });
      onChange(result.file_url);
    } catch {
      setError("That image could not be uploaded. Try a smaller file.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p className="text-xs font-medium text-slate-600">{label}</p>
      {value ? (
        <div className="mt-1.5 flex items-center gap-3">
          <Image src={value} alt="" className="h-16 w-16 rounded-xl object-cover" />
          <Button type="button" size="sm" variant="outline" className="h-8 text-[11px]" onClick={() => onChange("")}>
            <X className="mr-1 h-3 w-3" /> Remove
          </Button>
        </div>
      ) : (
        <label className="mt-1.5 flex h-16 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-[11.5px] font-semibold text-slate-500">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          {busy ? "Uploading…" : "Upload a picture"}
          <input type="file" accept="image/*" className="hidden" onChange={upload} disabled={busy} />
        </label>
      )}
      {error && <p className="mt-1 text-[11px] text-red-600">{error}</p>}
    </div>
  );
}