'use client';

import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';

interface SubmitButtonProps {
  children: React.ReactNode;
  loadingText?: string;
  variant?: 'default' | 'outline' | 'ghost' | 'destructive' | 'secondary' | 'link';
  className?: string;
}

export function SubmitButton({
  children,
  loadingText = 'Loading...',
  variant = 'default',
  className = ''
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      disabled={pending}
      variant={variant}
      className={`w-full ${className}`}
    >
      {pending ? loadingText : children}
    </Button>
  );
}
