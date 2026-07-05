import React from "react";
import { QueueTask, useQueueStore } from "../stores/queueStore";
import { useTranslation } from "react-i18next";

export function TaskStatusBadge({
  status,
  className = "",
}: {
  status: string;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <span
      className={`px-2 py-0.5 rounded uppercase font-bold ${className}
      ${
        status === "Running"
          ? "bg-blue-500/10 text-blue-500"
          : status === "Completed"
            ? "bg-green-500/10 text-green-500"
            : status === "Failed"
              ? "bg-red-500/10 text-red-500"
              : status === "Cancelled"
                ? "bg-orange-500/10 text-orange-500"
                : "bg-eso-stone/10 text-eso-stone"
      }`}
    >
      {t(`status.${status}`, status)}
    </span>
  );
}

export function TaskCancelButton({
  task,
  className = "",
}: {
  task: QueueTask;
  className?: string;
}) {
  const { cancelTask } = useQueueStore();
  const { t } = useTranslation();

  if (task.status !== "Queued" && task.status !== "Running") {
    return null;
  }

  return (
    <button
      onClick={async (e) => {
        e.stopPropagation();
        await cancelTask(task.id);
      }}
      className={`bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded border border-red-500/20 transition-colors ${className}`}
    >
      {t("common.cancel")}
    </button>
  );
}

export function TaskLogs({ task }: { task: QueueTask | null }) {
  const logsEndRef = React.useRef<HTMLDivElement>(null);
  const autoScrollRef = React.useRef<boolean>(true);
  const { t } = useTranslation();

  React.useEffect(() => {
    // Auto-scroll logs to bottom if autoScroll is enabled
    if (autoScrollRef.current && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [task?.logs]);

  if (!task) {
    return (
      <div className="flex h-full items-center justify-center text-eso-stone/70 italic">
        {t("task.selectLogs")}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div
        className="flex-1 overflow-y-auto font-mono"
        onScroll={(e) => {
          const target = e.target as HTMLDivElement;
          const isAtBottom =
            target.scrollHeight - target.scrollTop - target.clientHeight < 10;
          autoScrollRef.current = isAtBottom;
        }}
      >
        {task.logs && task.logs.length > 0 ? (
          <div className="space-y-1">
            {task.logs.map((log, i) => (
              <div
                key={i}
                className="text-eso-stone hover:text-eso-light transition-colors"
              >
                {log}
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>
        ) : (
          <div className="text-eso-stone/70 italic">{t("task.noLogs")}</div>
        )}
      </div>

      {task.error && (
        <div className="mt-4 p-3 shrink-0 bg-red-500/10 border border-red-500/20 text-red-500 rounded-lg text-sm font-medium break-words">
          Error: {task.error}
        </div>
      )}
    </div>
  );
}
