import type { ReactNode } from "react";

export function FormError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="alert-error">
      {message}
    </p>
  );
}

export function FormSuccess({ message }: { message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p role="status" className="alert-success">
      {message}
    </p>
  );
}

export function FormWarning({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="alert-warning">
      {children}
    </p>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p id={id} className="text-sm font-semibold text-shine-error">
      {message}
    </p>
  );
}
