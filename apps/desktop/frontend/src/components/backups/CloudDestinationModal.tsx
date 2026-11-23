import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import { X, Cloud } from "lucide-react";
import { store } from "../../../wailsjs/go/models";
import { HelpButton } from "../help/HelpButton";
import { toast } from "react-hot-toast";
import {
  buildCloudDestinationPayload,
  CloudDestinationFormFields,
  CloudDestinationFormState,
  createDestinationFormState,
} from "./CloudDestinationFormFields";

interface CloudDestinationModalProps {
  isOpen: boolean;
  initialDestination?: store.CloudDestination | null;
  onClose: () => void;
  onSave: (dest: store.CloudDestination) => Promise<void>;
  onTest: (dest: store.CloudDestination) => Promise<void>;
}

export const CloudDestinationModal: React.FC<CloudDestinationModalProps> = ({
  isOpen,
  initialDestination,
  onClose,
  onSave,
  onTest,
}) => {
  const isEditing = Boolean(initialDestination?.id);

  const [formState, setFormState] = useState<CloudDestinationFormState>(() =>
    createDestinationFormState(initialDestination),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTestResult(null);
    setFormState(createDestinationFormState(initialDestination));
  }, [isOpen, initialDestination]);

  const handleTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      await onTest(buildCloudDestinationPayload(formState, initialDestination));
      setTestResult({
        ok: true,
        message: "Connection verified! Storage destination is reachable.",
      });
    } catch (err: any) {
      setTestResult({
        ok: false,
        message: err?.message || String(err),
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave(buildCloudDestinationPayload(formState, initialDestination));
      toast.success(
        isEditing ? "Destination updated!" : "Cloud destination added!",
      );
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save cloud destination");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-black/75 backdrop-blur-sm" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel className="w-full max-w-xl max-h-[90vh] flex flex-col bg-eso-navy border border-eso-charcoal rounded-2xl shadow-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-eso-charcoal flex items-center justify-between">
            <DialogTitle className="text-lg font-display text-eso-light flex items-center gap-2">
              <Cloud className="w-5 h-5 text-eso-gold" />
              <span>
                {isEditing
                  ? "Edit Cloud Destination"
                  : "Add Cloud Storage Destination"}
              </span>
              <HelpButton topicId="backups-and-cloud#cloud-destinations" />
            </DialogTitle>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-eso-stone hover:text-eso-light rounded-lg transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4"
          >
            <CloudDestinationFormFields
              state={formState}
              isEditing={isEditing}
              onChange={setFormState}
              onProviderChange={() => setTestResult(null)}
              testResult={testResult}
              isTesting={isTesting}
              isSaving={isSaving}
              onTest={() => void handleTest()}
              onCancel={onClose}
            />
          </form>
        </DialogPanel>
      </div>
    </Dialog>
  );
};
