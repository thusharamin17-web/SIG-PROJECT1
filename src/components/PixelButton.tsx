import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'accent';

interface PixelButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

export function PixelButton({
  variant = 'primary',
  className = '',
  children,
  ...props
}: PixelButtonProps) {
  return (
    <button
      className={`pixel-btn ${variant} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
