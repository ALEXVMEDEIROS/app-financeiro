"use client";

import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";

/** Caixa de marcar controlada que sobrevive ao "reset" do formulário (ver Radio). */
export function Caixa({ checked, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { checked: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (ref.current) ref.current.defaultChecked = checked;
  }, [checked]);
  return <input ref={ref} type="checkbox" checked={checked} {...props} />;
}
