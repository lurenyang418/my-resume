import { create } from "zustand";
import { useAIConfigStore } from "./useAIConfigStore";

export interface GrammarError {
  text: string;
  message: string;
  type: "spelling" | "grammar";
  suggestions: string[];
}

function isGrammarError(value: unknown): value is GrammarError {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const error = value as Record<string, unknown>;
  return (
    typeof error.text === "string" &&
    typeof error.message === "string" &&
    (error.type === "spelling" || error.type === "grammar") &&
    Array.isArray(error.suggestions) &&
    error.suggestions.every((suggestion) => typeof suggestion === "string")
  );
}

interface GrammarState {
  errors: GrammarError[];
  errorResumeId: string | null;
  isChecking: boolean;
  selectedErrorIndex: number;
  highlightKey: number;
  setErrors: (errors: GrammarError[]) => void;
  setIsChecking: (isChecking: boolean) => void;
  setSelectedErrorIndex: (selectedErrorIndex: number) => void;
  incrementHighlightKey: () => void;
  clearErrors: () => void;
  selectError: (index: number) => void;
  lastError: string | null;
  checkGrammar: (
    text: string,
    resumeId: string,
    locale: "zh" | "en"
  ) => Promise<boolean>;
}

let latestRequestId = 0;

export const useGrammarStore = create<GrammarState>()((set) => ({
  errors: [],
  errorResumeId: null,
  isChecking: false,
  selectedErrorIndex: -1,
  highlightKey: 0,
  lastError: null,
  setErrors: (errors) => set({ errors }),
  setIsChecking: (isChecking) => set({ isChecking }),
  setSelectedErrorIndex: (selectedErrorIndex) => set({ selectedErrorIndex }),
  incrementHighlightKey: () =>
    set((state) => ({ highlightKey: state.highlightKey + 1 })),
  clearErrors: () =>
    // There is no longer an error owner after clearing the error list.
    set({
      errors: [],
      errorResumeId: null,
      selectedErrorIndex: -1,
      lastError: null,
    }),
  selectError: (index: number) => set({ selectedErrorIndex: index }),

  checkGrammar: async (
    text: string,
    resumeId: string,
    locale: "zh" | "en"
  ) => {
    const requestId = ++latestRequestId;
    const { openaiApiKey, openaiModelId, openaiApiEndpoint } = useAIConfigStore.getState();

    set({
      errors: [],
      isChecking: true,
      errorResumeId: resumeId,
      selectedErrorIndex: -1,
      lastError: null,
    });

    try {
      const response = await fetch("/api/grammar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: text,
          apiKey: openaiApiKey,
          model: openaiModelId,
          apiEndpoint: openaiApiEndpoint,
          locale,
        }),
      });

      if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
      }

      const data = await response.json();

      if (data.error) {
        throw new Error(data.error);
      }

      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error("No content in response");
      }

      const parsed: unknown = JSON.parse(content);
      const parsedErrors =
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed) &&
        "errors" in parsed &&
        Array.isArray(parsed.errors)
          ? parsed.errors.filter(isGrammarError)
          : null;

      if (requestId !== latestRequestId) {
        // A newer request owns the UI now; do not surface the older request as
        // a user-visible failure.
        return true;
      }

      if (!parsedErrors) {
        set({ errors: [], lastError: "Invalid grammar response" });
        return false;
      }

      set({ errors: parsedErrors, lastError: null });
      return true;
    } catch (error) {
      console.error("Grammar check error:", error);
      if (requestId === latestRequestId) {
        set({
          errors: [],
          lastError:
            error instanceof Error ? error.message : "Grammar check failed",
        });
        return false;
      }
      return true;
    } finally {
      if (requestId === latestRequestId) set({ isChecking: false });
    }
  },
}));
