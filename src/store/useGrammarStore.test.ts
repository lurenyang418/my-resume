import { afterEach, describe, expect, it, vi } from "vitest";
import { useGrammarStore } from "./useGrammarStore";

describe("grammar store", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    useGrammarStore.setState({
      errors: [],
      errorResumeId: null,
      isChecking: false,
      selectedErrorIndex: -1,
      highlightKey: 0,
      lastError: null,
    });
  });

  it("reports a malformed but valid AI response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: JSON.stringify({ result: [] }) } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    const succeeded = await useGrammarStore
      .getState()
      .checkGrammar("Resume content", "resume-1", "en");

    expect(succeeded).toBe(false);
    expect(useGrammarStore.getState().lastError).toBe(
      "Invalid grammar response"
    );
    expect(useGrammarStore.getState().errors).toEqual([]);
  });
});
