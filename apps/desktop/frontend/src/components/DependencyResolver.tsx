import React, { useState } from 'react';
import { useAddonStore } from '../stores/addonStore';

interface DependencyResolverProps {
  depName: string;
}

export function DependencyResolver({ depName }: DependencyResolverProps) {
  const { openSingleDependencyModal } = useAddonStore();
  const [resolving, setResolving] = useState(false);

  const handleResolve = async () => {
    setResolving(true);
    try {
      await openSingleDependencyModal(depName);
    } catch (e: any) {
      alert(`Error resolving dependency: ${e}`);
    } finally {
      setResolving(false);
    }
  };

  return (
    <button 
      type="button"
      className="ml-2 px-2 py-0.5 bg-eso-gold/20 hover:bg-eso-gold/40 text-eso-gold rounded text-xs transition-colors font-semibold"
      onClick={handleResolve}
      disabled={resolving}
    >
      {resolving ? 'Resolving...' : 'Auto-Install'}
    </button>
  );
}
