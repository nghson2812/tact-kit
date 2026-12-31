import { Button } from "./button";
import { uiStrings } from "./strings";

/**
 * Button that appends older records below a list. Keeps keyboard focus while
 * loading and communicates offline state cleanly.
 */
export function LoadMoreButton({
  loading,
  onLoad,
  online = true,
  labels,
}: {
  loading: boolean;
  onLoad: () => void;
  online?: boolean;
  labels?: { loadMore?: string; loadingMore?: string; offline?: string };
}) {
  const offline = !online;
  return (
    <Button
      type="button"
      variant="outline"
      disabled={offline}
      aria-disabled={loading || undefined}
      aria-busy={loading}
      className="w-fit aria-disabled:opacity-50"
      onClick={() => { if (!loading) onLoad(); }}
    >
      {offline
        ? (labels?.offline ?? uiStrings.loadMoreOffline)
        : loading
          ? (labels?.loadingMore ?? uiStrings.loadingMore)
          : (labels?.loadMore ?? uiStrings.loadMore)}
    </Button>
  );
}
