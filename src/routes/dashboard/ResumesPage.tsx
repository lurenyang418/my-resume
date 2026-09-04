import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslations } from "@/i18n";
import { Plus, FileText, Settings, AlertCircle, Upload } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import {
  getConfig,
  getFileHandle,
  queryPermission,
} from "@/utils/fileSystem";
import { useResumeStore } from "@/store/useResumeStore";
import { initialResumeState } from "@/config/initialResumeData";
import { generateUUID } from "@/utils/uuid";
import { isResumeData, sanitizeResumeData } from "@/lib/resumeData";

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

const ResumesList = () => {
  return <ResumeWorkbench />;
};

const ResumeWorkbench = () => {
  const t = useTranslations();
  const {
    resumes,
    setActiveResume,
    updateResumeFromFile,
    addResume,
    deleteResume,
    createResume,
  } = useResumeStore();
  const navigate = useNavigate();
  const [hasConfiguredFolder, setHasConfiguredFolder] = React.useState(false);

  useEffect(() => {
    const syncResumesFromFiles = async () => {
      try {
        const handle = await getFileHandle("syncDirectory");
        if (!handle) return;

        const hasPermission = await queryPermission(handle);
        if (!hasPermission) return;

        const dirHandle = handle as FileSystemDirectoryHandle;
        const loadedResumes = new Map<string, ReturnType<typeof sanitizeResumeData>>();

        for await (const entry of dirHandle.values()) {
          if (entry.kind === "file" && entry.name.endsWith(".json")) {
            try {
              const file = await entry.getFile();
              const content = await file.text();
              const resumeData: unknown = JSON.parse(content);
              if (isResumeData(resumeData)) {
                const safeResume = sanitizeResumeData(resumeData);
                const current = loadedResumes.get(safeResume.id);
                if (
                  !current ||
                  Date.parse(safeResume.updatedAt) >= Date.parse(current.updatedAt)
                ) {
                  loadedResumes.set(safeResume.id, safeResume);
                }
              }
            } catch (error) {
              console.error("Error reading resume file:", error);
            }
          }
        }

        loadedResumes.forEach((resume) => updateResumeFromFile(resume));
      } catch (error) {
        console.error("Error syncing resumes from files:", error);
      }
    };

    if (Object.keys(resumes).length === 0) {
      syncResumesFromFiles();
    }
  }, [resumes, updateResumeFromFile]);

  useEffect(() => {
    const loadSavedConfig = async () => {
      try {
        const handle = await getFileHandle("syncDirectory");
        const path = await getConfig("syncDirectoryPath");
        if (handle && path) {
          setHasConfiguredFolder(true);
        }
      } catch (error) {
        console.error("Error loading saved config:", error);
      }
    };

    loadSavedConfig();
  }, []);

  const handleCreateResume = () => {
    const newId = createResume(null);
    setActiveResume(newId);
    navigate(`/app/workbench/${newId}`);
  };

  const handleImportJson = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";

    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        if (file.size > MAX_IMPORT_BYTES) {
          throw new Error("Resume file is too large");
        }

        const content = await file.text();
        const config: unknown = JSON.parse(content);

        if (!config || typeof config !== "object" || Array.isArray(config)) {
          throw new Error("Invalid resume file");
        }

        const importedConfig = config as Record<string, unknown>;
        const baseResume = structuredClone(initialResumeState);
        const importedBasic =
          importedConfig.basic &&
          typeof importedConfig.basic === "object" &&
          !Array.isArray(importedConfig.basic)
            ? (importedConfig.basic as Record<string, unknown>)
            : {};
        const importedPhotoConfig =
          importedBasic.photoConfig &&
          typeof importedBasic.photoConfig === "object" &&
          !Array.isArray(importedBasic.photoConfig)
            ? importedBasic.photoConfig
            : {};
        const newResume = {
          ...baseResume,
          ...importedConfig,
          basic: {
            ...baseResume.basic,
            ...importedBasic,
            photoConfig: {
              ...baseResume.basic.photoConfig,
              ...importedPhotoConfig,
            },
          },
          globalSettings: {
            ...baseResume.globalSettings,
            ...(importedConfig.globalSettings &&
            typeof importedConfig.globalSettings === "object" &&
            !Array.isArray(importedConfig.globalSettings)
              ? importedConfig.globalSettings
              : {}),
          },
          id: generateUUID(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        if (!isResumeData(newResume)) throw new Error("Invalid resume schema");
        addResume(sanitizeResumeData(newResume));
        toast.success(t("dashboard.resumes.importSuccess"));
      } catch (error) {
        console.error("Import error:", error);
        toast.error(t("dashboard.resumes.importError"));
      }
    };

    input.click();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-10 lg:px-8"
    >
      <motion.div
        className="flex w-full items-center justify-center"
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      >
        {hasConfiguredFolder ? (
          <Alert className="mb-6 bg-green-50/50 dark:bg-green-950/30 border-green-200 dark:border-green-900">
            <AlertDescription className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-green-700 dark:text-green-400">
                {t("dashboard.resumes.synced")}
              </span>
              <Button
                size="sm"
                variant="outline"
                className="w-full hover:bg-green-100 sm:ml-4 sm:w-auto dark:hover:bg-green-900"
                onClick={() => {
                  navigate("/app/dashboard/settings");
                }}
              >
                <Settings className="w-4 h-4 mr-2" />
                {t("dashboard.resumes.view")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <Alert
            variant="destructive"
            className="mb-6 bg-red-50/50 dark:bg-red-950/30 border-red-200 dark:border-red-900"
          >
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{t("dashboard.resumes.notice.title")}</AlertTitle>
            <AlertDescription className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-red-700 dark:text-red-400">
                {t("dashboard.resumes.notice.description")}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="w-full hover:bg-red-100 sm:ml-4 sm:w-auto dark:hover:bg-red-900"
                onClick={() => {
                  navigate("/app/dashboard/settings");
                }}
              >
                <Settings className="w-4 h-4 mr-2" />
                {t("dashboard.resumes.notice.goToSettings")}
              </Button>
            </AlertDescription>
          </Alert>
        )}
      </motion.div>

      <motion.div
        className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-center sm:justify-between"
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl dark:text-gray-100">
          {t("dashboard.resumes.myResume")}
        </h1>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 17 }}
          >
            <Button
              onClick={handleImportJson}
              variant="outline"
              className="w-full hover:bg-gray-100 dark:border-primary/50 dark:hover:bg-primary/10"
            >
              <Upload className="mr-2 h-4 w-4" />
              {t("dashboard.resumes.import")}
            </Button>
          </motion.div>
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 17 }}
          >
            <Button
              onClick={handleCreateResume}
              variant="default"
              className="w-full bg-gray-900 text-white hover:bg-gray-800 dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90"
            >
              <Plus className="mr-2 h-4 w-4" />
              {t("dashboard.resumes.create")}
            </Button>
          </motion.div>
        </div>
      </motion.div>

      <motion.div
        className="w-full flex-1"
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.2 }}
      >
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            transition={{ type: "spring", stiffness: 400, damping: 17 }}
            onClick={handleCreateResume}
          >
            <Card
              className={cn(
                "relative border border-dashed cursor-pointer h-[260px] transition-all duration-200",
                "hover:border-gray-400 hover:bg-gray-50",
                "dark:hover:border-primary dark:hover:bg-primary/10"
              )}
            >
              <CardContent className="flex-1 pt-6 text-center flex flex-col items-center justify-center">
                <motion.div
                  className="mb-4 p-4 rounded-full bg-gray-100 dark:bg-primary/10"
                  whileHover={{ rotate: 90 }}
                  transition={{ duration: 0.2 }}
                >
                  <Plus className="h-8 w-8 text-gray-600 dark:text-primary" />
                </motion.div>
                <CardTitle className="text-xl text-gray-900 dark:text-gray-100">
                  {t("dashboard.resumes.newResume")}
                </CardTitle>
                <CardDescription className="mt-2 text-gray-600 dark:text-gray-400">
                  {t("dashboard.resumes.newResumeDescription")}
                </CardDescription>
              </CardContent>
            </Card>
          </motion.div>

          <AnimatePresence>
            {Object.entries(resumes).map(([id, resume], index) => (
              <motion.div
                key={id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{
                  duration: 0.3,
                  delay: index * 0.1,
                }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <Card
                  className={cn(
                    "group border transition-all duration-200 h-[260px] flex flex-col",
                    "hover:border-gray-400 hover:bg-gray-50",
                    "dark:hover:border-primary dark:hover:bg-primary/10"
                  )}
                >
                  <CardContent className="relative flex-1 pt-6 text-center flex flex-col items-center">
                    <motion.div
                      className="mb-4 p-4 rounded-full bg-gray-100 dark:bg-primary/10"
                      whileHover={{ rotate: 90 }}
                      transition={{ duration: 0.2 }}
                    >
                      <FileText className="h-8 w-8 text-gray-600 dark:text-primary" />
                    </motion.div>
                    <CardTitle className="text-xl line-clamp-1 text-gray-900 dark:text-gray-100">
                      {resume.title || t("dashboard.resumes.untitled")}
                    </CardTitle>
                    <CardDescription className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                      {t("dashboard.resumes.created")}
                      <span className="ml-2">
                        {new Date(resume.createdAt).toLocaleDateString()}
                      </span>
                    </CardDescription>
                  </CardContent>
                  <CardFooter className="pt-0 pb-4 px-4">
                    <div className="grid grid-cols-2 gap-2 w-full">
                      <motion.div
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 17,
                        }}
                      >
                        <Button
                          variant="outline"
                          className="w-full text-sm hover:bg-gray-100 dark:border-primary/50 dark:hover:bg-primary/10"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveResume(id);
                            navigate(`/app/workbench/${id}`);
                          }}
                        >
                          {t("common.edit")}
                        </Button>
                      </motion.div>
                      <motion.div
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 17,
                        }}
                      >
                        <Button
                          variant="outline"
                          className="w-full text-sm text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-500 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteResume(resume);
                          }}
                        >
                          {t("common.delete")}
                        </Button>
                      </motion.div>
                    </div>
                  </CardFooter>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default ResumesList;
