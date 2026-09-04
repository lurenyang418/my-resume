/** @vitest-environment jsdom */

import { describe, expect, it } from "vitest";
import { sanitizeRichHtml } from "./sanitizeHtml";
import { isResumeData } from "./resumeData";
import { initialResumeState } from "@/config/initialResumeData";

describe("sanitizeRichHtml", () => {
  it("removes executable markup and event handlers", () => {
    const result = sanitizeRichHtml(
      '<script>alert(1)</script><img src=x onerror=alert(1)><p onclick="alert(1)">safe</p>'
    );

    expect(result).toBe("<p>safe</p>");
  });

  it("keeps supported resume formatting", () => {
    const result = sanitizeRichHtml(
      '<ul class="custom-list"><li><strong>TypeScript</strong></li></ul>'
    );

    expect(result).toBe(
      '<ul class="custom-list"><li><strong>TypeScript</strong></li></ul>'
    );
  });

  it("rejects malformed nested resume fields", () => {
    const resume = {
      ...structuredClone(initialResumeState),
      id: "resume-1",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    expect(isResumeData(resume)).toBe(true);
    expect(
      isResumeData({
        ...resume,
        education: [{ ...resume.education[0], description: 123 }],
      })
    ).toBe(false);
  });

  it("rejects invalid resume metadata and settings", () => {
    const resume = {
      ...structuredClone(initialResumeState),
      id: "resume-1",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    expect(isResumeData({ ...resume, id: "" })).toBe(false);
    expect(isResumeData({ ...resume, createdAt: "not-a-date" })).toBe(false);
    expect(
      isResumeData({
        ...resume,
        basic: {
          ...resume.basic,
          photoConfig: { ...resume.basic.photoConfig, aspectRatio: "square" },
        },
      })
    ).toBe(false);
    expect(
      isResumeData({
        ...resume,
        globalSettings: { ...resume.globalSettings, lineHeight: 10 },
      })
    ).toBe(false);
  });
});
