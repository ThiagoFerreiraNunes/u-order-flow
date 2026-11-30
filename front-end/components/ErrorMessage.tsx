import React from 'react';

interface ErrorMessageProps {
  message: string | null | undefined;
  className?: string;
  variant?: 'banner' | 'card' | 'inline';
  children?: React.ReactNode;
}

export function ErrorMessage({
  message,
  className = '',
  variant = 'card',
  children,
}: ErrorMessageProps) {
  if (!message) return null;

  if (variant === 'banner') {
    return (
      <div
        className={`px-6 py-3.5 text-sm text-red-600 bg-red-50 border-b border-red-100 flex items-center justify-between gap-4 ${className}`}
        role="alert"
      >
        <span>{message}</span>
        {children}
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <p className={`text-sm text-red-600 ${className}`} role="alert">
        {message}
      </p>
    );
  }

  // Default 'card' style matching the red text, light red background alert format
  return (
    <div
      className={`bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3 flex items-center justify-between gap-4 ${className}`}
      role="alert"
    >
      <span>{message}</span>
      {children}
    </div>
  );
}
