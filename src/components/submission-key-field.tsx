
"use client";

import { useEffect, useRef } from "react";

type Props = {
  resetOn: string | null;
};

export function SubmissionKeyField({
  resetOn,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Generate a request ID when the user submits.
  // Retain the same ID during retries.
  useEffect(() => {
    const input = inputRef.current;
    const form = input?.form;

    if (!input || !form) return;

    const prepareSubmission = () => {
      if (!input.value) {
        input.value = crypto.randomUUID();
      }
    };

    form.addEventListener(
      "submit",
      prepareSubmission,
      true
    );

    return () => {
      form.removeEventListener(
        "submit",
        prepareSubmission,
        true
      );
    };
  }, []);

  // After a successful save, prepare the field
  // for a new transaction.
  useEffect(() => {
    if (resetOn && inputRef.current) {
      inputRef.current.value = "";
    }
  }, [resetOn]);

  return (
    <input
      ref={inputRef}
      type="hidden"
      name="request_key"
      defaultValue=""
    />
  );
}
