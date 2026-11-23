import React, { useState } from "react";
import { Plus, Cloud } from "lucide-react";
import { toast } from "react-hot-toast";
import { store } from "../../../wailsjs/go/models";
import { useAccountStore } from "../../stores/accountStore";
import { useBackupStore } from "../../stores/backupStore";
import { useSettingsStore } from "../../stores/settingsStore";
import { useCloudDestinationActions } from "../../hooks/useCloudDestinationActions";
import { getEffectiveDestinations } from "../../utils/cloudDestinations";
import { HelpButton } from "../help/HelpButton";
import { CloudDestinationCard } from "../../views/settings/account/CloudDestinationCard";
import {
  buildCloudDestinationPayload,
  CloudDestinationFormFields,
  CloudDestinationFormState,
  createDestinationFormState,
} from "./CloudDestinationFormFields";

interface CloudDestinationsSetupPanelProps {
  title?: string;
  description?: string;
  helpTopicId?: string;
  isAccountEnabled: boolean;
  ensureCloudBackupsEnabled?: () => Promise<void>;
  onMutated?: () => void;
}

export const CloudDestinationsSetupPanel: React.FC<
  CloudDestinationsSetupPanelProps
> = ({
  title = "Cloud Storage Destinations",
  description = "Configure Google Drive, Microsoft OneDrive, Dropbox, S3, or Azure Storage — or leave empty for Local Snapshots Only.",
  helpTopicId = "backups-and-cloud#cloud-destinations",
  isAccountEnabled,
  ensureCloudBackupsEnabled,
  onMutated,
}) => {
  const { config } = useSettingsStore();
  const { session, isSigningIn, linkingProvider, linkProvider } =
    useAccountStore();
  const {
    destinations: storeDestinations,
    syncStatus,
    isSyncing,
    testDestination,
  } = useBackupStore();

  const effectiveDestinations = getEffectiveDestinations(
    config,
    storeDestinations,
  );

  const {
    testingDestId,
    authingDestId,
    handleSaveDestination,
    handleToggleEnabled,
    handleToggleSyncEnabled,
    handleAuthenticateDestination,
    handleDisconnectDestination,
    handleTestDestination,
    handleRemoveDestination,
  } = useCloudDestinationActions({
    isAccountEnabled,
    ensureCloudBackupsEnabled,
    onMutated,
  });

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingDest, setEditingDest] = useState<store.CloudDestination | null>(
    null,
  );
  const [formState, setFormState] = useState<CloudDestinationFormState>(() =>
    createDestinationFormState(null),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isTestingDraft, setIsTestingDraft] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const openNewEditor = () => {
    setEditingDest(null);
    setFormState(createDestinationFormState(null));
    setTestResult(null);
    setIsEditorOpen(true);
  };

  const openEditEditor = (dest: store.CloudDestination) => {
    setEditingDest(dest);
    setFormState(createDestinationFormState(dest));
    setTestResult(null);
    setIsEditorOpen(true);
  };

  const handleTestDraft = async () => {
    setIsTestingDraft(true);
    setTestResult(null);
    try {
      await ensureCloudBackupsEnabled?.();
      await testDestination(buildCloudDestinationPayload(formState, editingDest));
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
      setIsTestingDraft(false);
    }
  };

  const handleSaveDraft = async () => {
    setIsSaving(true);
    try {
      await handleSaveDestination(
        buildCloudDestinationPayload(formState, editingDest),
      );
      toast.success(
        editingDest ? "Destination updated!" : "Cloud destination added!",
      );
      setIsEditorOpen(false);
      setEditingDest(null);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save cloud destination");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-4 bg-eso-charcoal/40 rounded-xl border border-eso-charcoal space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-xs sm:text-sm font-semibold text-eso-light flex items-center gap-1.5">
            <Cloud className="w-4 h-4 text-eso-gold shrink-0" />
            <span>{title}</span>
            <HelpButton variant="subtle" topicId={helpTopicId} />
          </h4>
          <p className="text-[11px] sm:text-xs text-eso-stone mt-0.5">
            {description}
          </p>
        </div>
        {!isEditorOpen && (
          <button
            type="button"
            onClick={openNewEditor}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-eso-gold hover:bg-eso-gold-dim text-eso-navy text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0 self-start sm:self-center"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Cloud Destination</span>
          </button>
        )}
      </div>

      {isEditorOpen && (
        <div
          data-testid="cloud-destination-inline-editor"
          className="p-4 rounded-xl bg-eso-navy/80 border border-eso-gold/40 space-y-3"
        >
          <div className="text-xs font-semibold text-eso-light">
            {editingDest
              ? `Edit ${editingDest.name}`
              : "Configure Cloud Destination"}
          </div>
          <CloudDestinationFormFields
            state={formState}
            isEditing={Boolean(editingDest?.id)}
            onChange={setFormState}
            onProviderChange={() => setTestResult(null)}
            testResult={testResult}
            isTesting={isTestingDraft}
            isSaving={isSaving}
            onTest={() => void handleTestDraft()}
            onCancel={() => {
              setIsEditorOpen(false);
              setEditingDest(null);
            }}
            submitButtonType="button"
            onSubmitClick={() => void handleSaveDraft()}
          />
        </div>
      )}

      {effectiveDestinations.length > 0 ? (
        <div className="space-y-2.5">
          {effectiveDestinations.map((dest) => {
            const destSync = syncStatus?.destinations?.find(
              (ds) => ds.destination_id === dest.id,
            );
            return (
              <CloudDestinationCard
                key={dest.id}
                destination={dest}
                destSync={destSync}
                session={session}
                isAccountEnabled={isAccountEnabled}
                isSigningIn={isSigningIn}
                linkingProvider={linkingProvider}
                isSyncing={isSyncing}
                isTesting={testingDestId === dest.id}
                isAuthing={authingDestId === dest.id}
                showRuntimeActions={false}
                onToggleEnabled={(d, enabled) =>
                  void handleToggleEnabled(d, enabled)
                }
                onToggleSyncEnabled={(d, syncEnabled) =>
                  void handleToggleSyncEnabled(d, syncEnabled)
                }
                onLinkProvider={(provider) => void linkProvider(provider)}
                onAuthenticate={(d) => void handleAuthenticateDestination(d)}
                onDisconnect={(d) => void handleDisconnectDestination(d)}
                onTest={(d) => void handleTestDestination(d)}
                onEdit={openEditEditor}
                onRemove={(d) => void handleRemoveDestination(d)}
              />
            );
          })}
        </div>
      ) : (
        !isEditorOpen && (
          <div className="p-3 rounded-lg bg-eso-navy/50 border border-eso-charcoal text-xs text-eso-stone">
            Local Snapshots Only — no remote cloud storage destinations
            configured.
          </div>
        )
      )}
    </div>
  );
};
