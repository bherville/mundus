import React from 'react';
import { CheckCircle, AlertCircle, Clock } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  switch (status) {
    case 'installed':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <CheckCircle className="w-3.5 h-3.5" />
          Installed
        </span>
      );
    case 'update_ready':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-eso-gold/10 text-eso-gold border border-eso-gold/20">
          <AlertCircle className="w-3.5 h-3.5" />
          Update Available
        </span>
      );
    case 'available':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">
          <Clock className="w-3.5 h-3.5" />
          Not Installed
        </span>
      );
    case 'Unmanaged':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-gray-500/10 text-gray-400 border border-gray-500/20">
          <AlertCircle className="w-3.5 h-3.5" />
          Unmanaged
        </span>
      );
    default:
      return null;
  }
}
