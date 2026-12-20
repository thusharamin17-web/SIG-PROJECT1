import type { ReactNode } from 'react';

interface DialogBoxProps {
  children: ReactNode;
  showArrow?: boolean;
  className?: string;
}

export function DialogBox({
  children,
  showArrow = false,
  className = '',
}: DialogBoxProps) {
  return (
    <section className={`dialog-box ${className}`.trim()}>
      {children}
      {showArrow && (
        <span className="dialog-prompt-arrow" aria-hidden="true">
          ▼
        </span>
      )}
    </section>
  );
}
