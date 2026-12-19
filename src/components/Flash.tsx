import { flashFrom } from "@/lib/flash";

export function Flash({ params }: { params: Record<string, string | string[] | undefined> }) {
  const { msg, error } = flashFrom(params);
  return (
    <>
      {msg && (
        <div className="notice notice-success" role="status">
          {msg}
        </div>
      )}
      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}
    </>
  );
}
