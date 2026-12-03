export function ActionFeedback({
  message,
  success,
}: {
  message: string | null | undefined;
  success: boolean;
}) {
  if (!message) return null;

  return (
    <p
      role={success ? "status" : "alert"}
      className="action-feedback"
      data-outcome={success ? "success" : "error"}
    >
      {message}
    </p>
  );
}
