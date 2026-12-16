import { CircleCheck, CircleAlert } from "lucide-react";

export function ActionFeedback({ message, success }: {
  message: string | null | undefined;
  success: boolean;
}) {
  if (!message) return null;
  const Icon = success ? CircleCheck : CircleAlert;
  return (
    <p role={success ? "status" : "alert"} className="action-feedback"
      data-outcome={success ? "success" : "error"}>
      <Icon size={19} aria-hidden="true" />{message}
    </p>
  );
}
