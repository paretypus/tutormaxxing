"use client";

import { useEffect, useRef, useState } from "react";

export function useFormResetKey(token: unknown) {
  const [formResetKey, setFormResetKey] = useState(0);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setFormResetKey((current) => current + 1);
  }, [token]);

  return formResetKey;
}
