
import React, { useEffect, useMemo, useState, useRef } from "react";
import { throttle } from "@/lib/utils";
import { DEFAULT_TEMPLATES } from "@/config";
import { cn } from "@/lib/utils";
import { useResumeStore } from "@/store/useResumeStore";
import { useGrammarCheck } from "@/hooks/useGrammarCheck";
import { useTranslations } from "@/i18n";
import ResumeTemplateComponent from "../templates";
import PreviewDock from "./PreviewDock";

function clearGrammarHighlights(root: HTMLElement) {
  root.querySelectorAll("[data-grammar-highlight]").forEach((element) => {
    const parent = element.parentNode;
    if (!parent) return;
    while (element.firstChild) {
      parent.insertBefore(element.firstChild, element);
    }
    parent.removeChild(element);
  });
}

function findGrammarMatch(text: string, query: string, startAt: number) {
  const normalizedQuery = query.trim();
  if (!normalizedQuery) return null;

  const parts = normalizedQuery.split(/\s+/).map((part) =>
    part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  );
  const pattern = new RegExp(parts.join("\\s+"), "u");
  const match = pattern.exec(text.slice(startAt));
  if (!match || match.index === undefined) return null;
  return {
    start: startAt + match.index,
    length: match[0].length,
  };
}

function applyGrammarHighlights(
  root: HTMLElement,
  errors: Array<{ text: string; message: string; type: string }>,
  selectedErrorIndex: number
) {
  clearGrammarHighlights(root);
  if (errors.length === 0) return;

  const textNodes: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let currentNode: Node | null = walker.nextNode();
  while (currentNode) {
    const parent = currentNode.parentElement;
    if (parent && !parent.closest("style, script, [data-grammar-highlight]")) {
      textNodes.push(currentNode as Text);
    }
    currentNode = walker.nextNode();
  }

  const nextSearchOffset = new Map<Text, number>();
  errors.forEach((error, index) => {
    let matched = false;

    for (const textNode of textNodes) {
      const startAt = nextSearchOffset.get(textNode) ?? 0;
      const match = findGrammarMatch(textNode.data, error.text, startAt);
      if (!match) continue;

      const range = document.createRange();
      range.setStart(textNode, match.start);
      range.setEnd(textNode, match.start + match.length);

      const highlight = document.createElement("span");
      highlight.dataset.grammarHighlight = "true";
      highlight.dataset.grammarIndex = String(index);
      highlight.className = [
        "grammar-error",
        error.type,
        index === selectedErrorIndex ? `active-${index}` : "",
      ]
        .filter(Boolean)
        .join(" ");
      highlight.title = error.message;
      try {
        range.surroundContents(highlight);
        nextSearchOffset.set(textNode, match.start + match.length);
        matched = true;
        break;
      } catch {
        // Ignore overlapping or non-wrappable matches from model output.
      }
    }

    if (!matched && import.meta.env.DEV && error.text.trim()) {
      console.debug("Grammar result could not be highlighted", { index });
    }
  });

  if (selectedErrorIndex >= 0) {
    const selected = root.querySelector<HTMLElement>(
      `[data-grammar-index="${selectedErrorIndex}"]`
    );
    selected?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

interface PreviewPanelProps {
  sidePanelCollapsed: boolean;
  editPanelCollapsed: boolean;
  previewPanelCollapsed: boolean;
  toggleSidePanel: () => void;
  toggleEditPanel: () => void;
}

const PageBreakLine = React.memo(
  ({
    pageNumber,
    pageHeightPx,
    label,
  }: {
    pageNumber: number;
    pageHeightPx: number;
    label: string;
  }) => {
    return (
      <div
        className="absolute left-0 right-0 pointer-events-none page-break-line"
        style={{
          top: `${pageHeightPx * pageNumber}px`,
          breakAfter: "page",
          breakBefore: "page",
        }}
      >
        <div className="relative w-full">
          <div className="absolute w-full border-t-2 border-dashed border-red-400" />
          <div className="absolute right-0 -top-6 text-xs text-red-500">
            {label.replace("{page}", String(pageNumber))}
          </div>
        </div>
      </div>
    );
  }
);

PageBreakLine.displayName = "PageBreakLine";

const PreviewPanel = ({
  sidePanelCollapsed,
  editPanelCollapsed,
  toggleSidePanel,
  toggleEditPanel,
}: PreviewPanelProps) => {
  const { activeResume } = useResumeStore();
  const { errors, errorResumeId, selectedErrorIndex } = useGrammarCheck();
  const t = useTranslations("previewDock");
  const template = useMemo(() => {
    return (
      DEFAULT_TEMPLATES.find((t) => t.id === activeResume?.templateId) ||
      DEFAULT_TEMPLATES[0]
    );
  }, [activeResume?.templateId]);

  const previewRef = useRef<HTMLDivElement>(null);
  const resumeContentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState(0);
  const [previewScale, setPreviewScale] = useState(1);
  const grammarErrors = useMemo(
    () => (activeResume && errorResumeId === activeResume.id ? errors : []),
    [activeResume, errorResumeId, errors]
  );

  useEffect(() => {
    if (!resumeContentRef.current) return;
    const timer = window.setTimeout(() => {
      if (!resumeContentRef.current) return;
      applyGrammarHighlights(
        resumeContentRef.current,
        grammarErrors,
        selectedErrorIndex
      );
    }, 120);
    return () => window.clearTimeout(timer);
  }, [activeResume?.id, activeResume?.updatedAt, grammarErrors, selectedErrorIndex]);

  useEffect(() => {
    const container = previewRef.current;
    if (!container) return;

    const A4_WIDTH_PX = 210 * 3.78;
    const updateScale = () => {
      const availableWidth = Math.max(0, container.clientWidth - 32);
      setPreviewScale(Math.min(1, availableWidth / A4_WIDTH_PX));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeResume?.id]);

  const updateContentHeight = () => {
    if (resumeContentRef.current) {
      const height = resumeContentRef.current.clientHeight;
      if (height > 0) {
        if (height !== contentHeight) {
          setContentHeight(height);
        }
      }
    }
  };

  useEffect(() => {
    const debouncedUpdate = throttle(() => {
      requestAnimationFrame(() => {
        updateContentHeight();
      });
    }, 100);

    const observer = new MutationObserver(debouncedUpdate);

    if (resumeContentRef.current) {
      observer.observe(resumeContentRef.current, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true,
      });

      updateContentHeight();
    }

    const resizeObserver = new ResizeObserver(debouncedUpdate);

    if (resumeContentRef.current) {
      resizeObserver.observe(resumeContentRef.current);
    }

    return () => {
      observer.disconnect();
      resizeObserver.disconnect();
    };
  }, [activeResume?.id]);

  useEffect(() => {
    if (activeResume) {
      const timer = setTimeout(updateContentHeight, 300);
      return () => clearTimeout(timer);
    }
  }, [activeResume]);

  const { pageHeightPx, pageBreakCount } = useMemo(() => {
    const MM_TO_PX = 3.78;
    const A4_HEIGHT_MM = 297;

    let pagePaddingMM = 0;
    if (activeResume?.globalSettings?.pagePadding) {
      pagePaddingMM = activeResume.globalSettings.pagePadding / MM_TO_PX;
    }

    const CONTENT_HEIGHT_MM = A4_HEIGHT_MM - pagePaddingMM;
    const pageHeightPx = CONTENT_HEIGHT_MM * MM_TO_PX;

    if (contentHeight <= 0) {
      return { pageHeightPx, pageBreakCount: 0 };
    }

    const pageCount = Math.max(1, Math.ceil(contentHeight / pageHeightPx));
    const pageBreakCount = Math.max(0, pageCount - 1);

    return { pageHeightPx, pageBreakCount };
  }, [contentHeight, activeResume?.globalSettings?.pagePadding]);

  if (!activeResume) return null;

  const scaledPreviewHeight =
    Math.max(contentHeight, 297 * 3.78) * previewScale + 32;

  return (
    <div
      ref={previewRef}
      className="relative h-full w-full min-w-0 overflow-x-clip bg-gray-100"
      style={{
        fontFamily: "MiSans VF, sans-serif",
      }}
    >
      <div
        className="relative w-full overflow-hidden"
        style={{ height: `${scaledPreviewHeight}px` }}
      >
        <div
          className={cn(
            "absolute left-1/2 top-4 w-[210mm] min-w-[210mm] min-h-[297mm] origin-top",
            "bg-white",
            "shadow-lg"
          )}
          style={{
            transform: `translateX(-50%) scale(${previewScale})`,
          }}
        >
          <div
            ref={resumeContentRef}
            id="resume-preview"
            style={{
              padding: `${activeResume.globalSettings?.pagePadding}px`,
            }}
            className="relative"
          >
            <style>{`
              .grammar-error {
                cursor: help;
                border-bottom: 2px dashed;
                transition: background-color 0.2s ease;
              }

              .grammar-error.spelling {
                border-color: #ef4444;
              }

              .grammar-error.grammar {
                border-color: #f59e0b;
              }

              .grammar-error:hover {
                background-color: rgba(239, 68, 68, 0.1);
              }

              /* 使用属性选择器匹配所有active-*类 */
              .grammar-error[class*="active-"] {
                animation: highlight 2s ease-in-out;
              }

              @keyframes highlight {
                0% {
                  background-color: transparent;
                }
                20% {
                  background-color: rgba(239, 68, 68, 0.2);
                }
                80% {
                  background-color: rgba(239, 68, 68, 0.2);
                }
                100% {
                  background-color: transparent;
                }
              }
            `}</style>
            <ResumeTemplateComponent data={activeResume} template={template} />
            {contentHeight > 0 && (
              <>
                <div key={`page-breaks-container-${contentHeight}`}>
                  {Array.from(
                    { length: Math.min(pageBreakCount, 20) },
                    (_, i) => {
                      const pageNumber = i + 1;

                      const pageLinePosition = pageHeightPx * pageNumber;

                      if (pageLinePosition <= contentHeight) {
                        return (
                          <PageBreakLine
                            key={`page-break-${pageNumber}`}
                            pageNumber={pageNumber}
                            pageHeightPx={pageHeightPx}
                            label={t("pageBreak.end")}
                          />
                        );
                      }
                      return null;
                    }
                  ).filter(Boolean)}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <PreviewDock
        sidePanelCollapsed={sidePanelCollapsed}
        editPanelCollapsed={editPanelCollapsed}
        toggleSidePanel={toggleSidePanel}
        toggleEditPanel={toggleEditPanel}
        resumeContentRef={resumeContentRef}
      />
    </div>
  );
};

export default PreviewPanel;
