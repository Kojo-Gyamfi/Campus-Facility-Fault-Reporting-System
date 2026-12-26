"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Returns `focusField(id)`, which moves focus to that element after the next render.
 * Waiting for the render matters after a failed submit: the form's fieldset is still
 * disabled when the error arrives, and a disabled input cannot take focus.
 */
export function useFocusRequest(): (id: string) => void {
  // A new object each time, so asking for the same field twice still runs the effect.
  const [request, setRequest] = useState<{ id: string } | null>(null);

  useEffect(() => {
    if (request) document.getElementById(request.id)?.focus();
  }, [request]);

  return useCallback((id: string) => setRequest({ id }), []);
}
