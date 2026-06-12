import React from 'react';
import { Loader2 } from 'lucide-react';

export function LoadingView({ message }: { message?: string }) {
  return (
    <div className="flex flex-col h-full items-center justify-center space-y-4">
      <Loader2 className="w-12 h-12 animate-spin text-eso-gold" />
      {message && <p className="text-eso-stone">{message}</p>}
    </div>
  );
}

export function ErrorBox({ error, prefix }: { error: string, prefix?: string }) {
  return (
    <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl">
      {prefix ? `${prefix}: ` : ''}{error}
    </div>
  );
}

export function EmptyState({ 
  icon: Icon, 
  title, 
  message, 
  iconColorClass = 'text-eso-light opacity-20',
  children
}: { 
  icon: any, 
  title: string, 
  message: string,
  iconColorClass?: string,
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-col h-full items-center justify-center text-eso-stone space-y-4">
      <Icon className={`w-24 h-24 ${iconColorClass}`} />
      <h2 className="text-2xl font-display text-eso-light">{title}</h2>
      <p>{message}</p>
      {children}
    </div>
  );
}
