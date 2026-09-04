import { useState, useEffect } from "react";
import { Folder } from "lucide-react";
import { useTranslations } from "@/i18n";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  getFileHandle,
  getConfig,
  queryPermission,
  storeFileHandle,
  storeConfig,
  verifyPermission,
  writeResumeToDirectory,
} from "@/utils/fileSystem";
import { useResumeStore } from "@/store/useResumeStore";

const SettingsPage = () => {
  const [directoryHandle, setDirectoryHandle] =
    useState<FileSystemDirectoryHandle | null>(null);
  const [savedHandle, setSavedHandle] =
    useState<FileSystemDirectoryHandle | null>(null);
  const [folderPath, setFolderPath] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);
  const t = useTranslations();

  useEffect(() => {
    const loadSavedConfig = async () => {
      try {
        const handle = await getFileHandle("syncDirectory");
        const path = await getConfig("syncDirectoryPath");

        if (handle && path) {
          const directory = handle as FileSystemDirectoryHandle;
          const hasPermission = await queryPermission(directory);
          setSavedHandle(directory);
          setFolderPath(path);
          setDirectoryHandle(hasPermission ? directory : null);
        }
      } catch (error) {
        console.error("Error loading saved config:", error);
      }
    };

    loadSavedConfig();
  }, []);

  const handleSelectDirectory = async () => {
    setIsSaving(true);
    try {
      if (!("showDirectoryPicker" in window)) {
        alert(
          "Your browser does not support directory selection. Please use a modern browser."
        );
        return;
      }

      let handle: FileSystemDirectoryHandle | null = null;
      if (savedHandle && !directoryHandle) {
        try {
          if (await verifyPermission(savedHandle)) {
            handle = savedHandle;
          }
        } catch {
          // Stale handles should fall through to a fresh directory picker.
        }
      }
      if (!handle) {
        handle = await window.showDirectoryPicker({ mode: "readwrite" });
      }
      const hasPermission = await verifyPermission(handle);
      if (hasPermission) {
        const path = handle.name;
        const resumes = Object.values(useResumeStore.getState().resumes);
        await Promise.all(
          resumes.map((resume) => writeResumeToDirectory(handle, resume))
        );
        await storeFileHandle("syncDirectory", handle);
        await storeConfig("syncDirectoryPath", path);
        setSavedHandle(handle);
        setDirectoryHandle(handle);
        setFolderPath(path);
      } else {
        toast.error(t("dashboard.settings.sync.permissionDenied"));
      }
    } catch (error) {
      console.error("Error selecting directory:", error);
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast.error(t("dashboard.settings.sync.error"));
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("dashboard.settings.title")}
        </h2>
      </div>

      <Card className="overflow-hidden border border-gray-200 dark:border-gray-800 shadow-sm hover:shadow-md transition-all duration-300">
        <CardHeader className="space-y-4">
          <CardTitle className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950">
              <Folder className="h-6 w-6 text-emerald-500 dark:text-emerald-400" />
            </div>
            <span>{t("dashboard.settings.sync.title")}</span>
          </CardTitle>
          <CardDescription className="text-base">
            {t("dashboard.settings.sync.description")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 px-4 pb-6 pt-4 sm:px-8 sm:pb-8 sm:pt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1 relative">
              {folderPath ? (
                <div className="h-11 px-3 flex items-center gap-2 bg-gray-50 dark:bg-gray-900 border rounded-md">
                  <Folder className="h-4 w-4 text-emerald-500" />
                  <span className="truncate">{folderPath}</span>
                  {!directoryHandle && (
                    <span className="ml-auto shrink-0 text-xs text-amber-600 dark:text-amber-400">
                      {t("dashboard.settings.sync.permissionRequired")}
                    </span>
                  )}
                </div>
              ) : (
                <div className="h-11 px-3 flex items-center text-gray-500 bg-gray-50 dark:bg-gray-900 border rounded-md">
                  {t("dashboard.settings.syncDirectory.noFolderConfigured")}
                </div>
              )}
            </div>
            <Button
              onClick={handleSelectDirectory}
              variant="default"
              disabled={isSaving}
              className="h-11 w-full sm:w-auto sm:min-w-[120px]"
            >
              {isSaving
                ? t("dashboard.settings.sync.saving")
                : t("dashboard.settings.sync.select")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SettingsPage;
