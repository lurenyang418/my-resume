import React, { useCallback } from "react";
import {
  Edit2,
  PanelRightClose,
  PanelRightOpen,
  SpellCheck2,
  Home,
  Copy,
} from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "@/i18n";
import { useNavigate } from "react-router-dom";
import { Dock, DockIcon } from "@/components/magicui/dock";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import TemplateSheet from "@/components/shared/TemplateSheet";
import { cn } from "@/lib/utils";
import { useGrammarCheck } from "@/hooks/useGrammarCheck";
import { useAIConfigStore } from "@/store/useAIConfigStore";
import { useResumeStore } from "@/store/useResumeStore";
import { useLocale } from "@/i18n";

interface PreviewDockProps {
  sidePanelCollapsed: boolean;
  editPanelCollapsed: boolean;
  toggleSidePanel: () => void;
  toggleEditPanel: () => void;
  resumeContentRef: React.RefObject<HTMLDivElement | null>;
}

const PreviewDock = ({
  sidePanelCollapsed,
  editPanelCollapsed,
  toggleSidePanel,
  toggleEditPanel,
  resumeContentRef,
}: PreviewDockProps) => {
  const navigate = useNavigate();
  const t = useTranslations("previewDock");
  const { checkGrammar, isChecking } = useGrammarCheck();
  const { duplicateResume, activeResumeId } = useResumeStore();
  const locale = useLocale();
  const {
    openaiApiKey,
    openaiModelId,
    openaiApiEndpoint,
  } = useAIConfigStore();

  const handleGrammarCheck = useCallback(async () => {
    if (!resumeContentRef.current) return;
    const isConfigured = openaiApiKey && openaiModelId && openaiApiEndpoint;

    if (!isConfigured) {
      toast.error(
        <>
          <span>{t("grammarCheck.configurePrompt")}</span>
          <Button
            className="p-0 h-auto text-white"
            onClick={() => navigate("/app/dashboard/ai")}
          >
            {t("grammarCheck.configureButton")}
          </Button>
        </>
      );
      return;
    }

    try {
      const text = resumeContentRef.current.innerText;
      if (!activeResumeId) return;
      const succeeded = await checkGrammar(text, activeResumeId, locale);
      if (!succeeded) {
        toast.error(t("grammarCheck.errorToast"));
      }
    } catch (error) {
      toast.error(t("grammarCheck.errorToast"));
    }
  }, [
    resumeContentRef,
    openaiApiKey,
    openaiModelId,
    openaiApiEndpoint,
    activeResumeId,
    locale,
    t,
  ]);

  const handleCopyResume = useCallback(() => {
    if (!activeResumeId) return;
    try {
      const newId = duplicateResume(activeResumeId);
      toast.success(t("copyResume.success"));
      navigate(`/app/workbench/${newId}`);
    } catch (error) {
      toast.error(t("copyResume.error"));
    }
  }, [activeResumeId, duplicateResume, navigate, t]);

  return (
    <div className="hidden md:block fixed top-1/2 right-3 transform -translate-y-1/2">
      <TooltipProvider delayDuration={0}>
        <Dock>
          <div className="flex flex-col gap-2">
            <DockIcon>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("switchTemplate")}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-lg",
                      "hover:bg-gray-100/50 dark:hover:bg-neutral-800/50"
                    )}
                  >
                    <TemplateSheet />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>{t("switchTemplate")}</p>
                </TooltipContent>
              </Tooltip>
            </DockIcon>
            <DockIcon>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={
                      isChecking
                        ? t("grammarCheck.checking")
                        : t("grammarCheck.idle")
                    }
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-lg",
                      "hover:bg-gray-100/50 dark:hover:bg-neutral-800/50",
                      "transition-all duration-200",
                      isChecking && "animate-pulse"
                    )}
                    onClick={handleGrammarCheck}
                  >
                    <SpellCheck2
                      className={cn("h-4 w-4", isChecking && "animate-spin")}
                    />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>
                    {isChecking
                      ? t("grammarCheck.checking")
                      : t("grammarCheck.idle")}
                  </p>
                </TooltipContent>
              </Tooltip>
            </DockIcon>
            <DockIcon>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("copyResume.tooltip")}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-lg",
                      "hover:bg-gray-100/50 dark:hover:bg-neutral-800/50"
                    )}
                    onClick={handleCopyResume}
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>{t("copyResume.tooltip")}</p>
                </TooltipContent>
              </Tooltip>
            </DockIcon>
            <div className="w-full h-[1px] bg-gray-200" />
            <DockIcon>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={
                      sidePanelCollapsed
                        ? t("sidePanel.expand")
                        : t("sidePanel.collapse")
                    }
                    onClick={toggleSidePanel}
                    className={cn(
                      "flex h-[30px] w-[30px] items-center justify-center rounded-sm transition-all",
                      "hover:bg-gray-100/50 dark:hover:bg-neutral-800/50",
                      "active:scale-95",
                      !sidePanelCollapsed && [
                        "bg-primary text-primary-foreground",
                        "hover:bg-primary/90 dark:hover:bg-primary/90",
                        "shadow-sm",
                      ]
                    )}
                  >
                    {sidePanelCollapsed && <PanelRightClose size={20} />}
                    {!sidePanelCollapsed && <PanelRightOpen size={20} />}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>
                    {sidePanelCollapsed
                      ? t("sidePanel.expand")
                      : t("sidePanel.collapse")}
                  </p>
                </TooltipContent>
              </Tooltip>
            </DockIcon>
            <DockIcon>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={
                      editPanelCollapsed
                        ? t("editPanel.expand")
                        : t("editPanel.collapse")
                    }
                    onClick={toggleEditPanel}
                    className={cn(
                      "flex h-[30px] w-[30px] items-center justify-center rounded-sm transition-all",
                      "hover:bg-gray-100/50 dark:hover:bg-neutral-800/50",
                      "active:scale-95",
                      !editPanelCollapsed && [
                        "bg-primary text-primary-foreground",
                        "hover:bg-primary/90 dark:hover:bg-primary/90",
                        "shadow-sm",
                      ]
                    )}
                  >
                    <Edit2 size={20} />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  {editPanelCollapsed
                    ? t("editPanel.expand")
                    : t("editPanel.collapse")}
                </TooltipContent>
              </Tooltip>
            </DockIcon>
            <div className="w-full h-[1px] bg-gray-200" />

            <DockIcon>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("backToDashboard")}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-lg",
                      "hover:bg-gray-100/50 dark:hover:bg-neutral-800/50"
                    )}
                    onClick={() => navigate("/app/dashboard")}
                  >
                    <Home className="h-4 w-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>{t("backToDashboard")}</p>
                </TooltipContent>
              </Tooltip>
            </DockIcon>
          </div>
        </Dock>
      </TooltipProvider>
    </div>
  );
};

export default PreviewDock;
