"use client";

import { useId, useRef, type DragEvent } from "react";
import { UploadCloud, FileText, X } from "lucide-react";
import { cn } from "@/shared/utils/cn";

type Props = {
  label?: string;
  hint?: string;
  error?: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  files: File[];
  onFilesChange: (files: File[]) => void;
};

/** Zona de carga de archivos: click + drag&drop, lista seleccionada, quitar. */
export function FileUpload({
  label = "Arrastra un archivo o haz clic para elegir",
  hint,
  error,
  accept,
  multiple = false,
  disabled = false,
  files,
  onFilesChange,
}: Props) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = hint ? id + "-hint" : undefined;
  const errorId = error ? id + "-error" : undefined;

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (disabled) return;
    const dropped = Array.from(event.dataTransfer.files);
    onFilesChange(multiple ? [...files, ...dropped] : dropped.slice(0, 1));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-label font-semibold text-brand-900">{label}</span>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => !disabled && inputRef.current?.click()}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-describedby={cn(hintId, errorId) || undefined}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !disabled) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed px-4 py-8 text-center transition",
          error ? "border-red-300 bg-red-50/50" : "border-brand-200 bg-surface hover:border-brand-500",
          disabled && "cursor-not-allowed opacity-60"
        )}
      >
        <UploadCloud size={24} className="text-brand-700" aria-hidden="true" />
        <span className="text-label text-slate-brand">
          {disabled ? "Carga no disponible" : label}
        </span>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          aria-describedby={cn(hintId, errorId) || undefined}
          className="sr-only"
          onChange={(e) => {
            const selected = Array.from(e.target.files ?? []);
            onFilesChange(multiple ? [...files, ...selected] : selected.slice(0, 1));
            e.target.value = "";
          }}
        />
      </div>
      {hint && !error && (
        <span id={hintId} className="text-caption text-slate-brand">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} role="alert" className="flex items-center gap-1 text-caption font-medium text-red-600">
          <span aria-hidden="true">⚠</span> {error}
        </span>
      )}
      {files.length > 0 && (
        <ul className="mt-1 flex flex-col gap-1.5">
          {files.map((file, index) => (
            <li
              key={file.name + index}
              className="flex items-center justify-between gap-2 rounded-button border border-brand-200 bg-white px-3 py-2 text-label"
            >
              <span className="flex min-w-0 items-center gap-2 text-brand-900">
                <FileText size={15} className="shrink-0 text-slate-brand" aria-hidden="true" />
                <span className="truncate">{file.name}</span>
                <span className="shrink-0 text-caption text-slate-brand">
                  {(file.size / 1024).toFixed(1)} KB
                </span>
              </span>
              <button
                type="button"
                aria-label={"Quitar " + file.name}
                onClick={() => onFilesChange(files.filter((_, i) => i !== index))}
                className="rounded p-1 text-slate-brand transition hover:bg-red-50 hover:text-red-600"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
