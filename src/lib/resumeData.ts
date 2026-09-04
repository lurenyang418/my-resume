import { sanitizeRichHtml } from "@/lib/sanitizeHtml";
import type {
  BasicFieldType,
  BasicInfo,
  CustomFieldType,
  CustomItem,
  Education,
  Experience,
  GlobalSettings,
  MenuSection,
  PhotoConfig,
  Project,
  ResumeData,
} from "@/types/resume";

type LegacyBasicInfo = BasicInfo & { githubKey?: string };

export function sanitizeResumeData(resume: ResumeData): ResumeData {
  const { githubKey: _legacyGithubKey, ...basic } = resume.basic as LegacyBasicInfo;
  const sanitizedBasic = {
    ...basic,
    fieldOrder: basic.fieldOrder?.filter((field) =>
      DISPLAYABLE_BASIC_FIELD_KEYS.has(field.key)
    ),
  };

  return {
    ...resume,
    // fieldOrder historically accepted object fields such as icons and
    // photoConfig. Keep the resume, but remove fields the editor cannot safely
    // render as text inputs.
    basic: sanitizedBasic,
    skillContent: sanitizeRichHtml(resume.skillContent),
    education: resume.education.map((item) => ({
      ...item,
      description: sanitizeRichHtml(item.description),
    })),
    experience: resume.experience.map((item) => ({
      ...item,
      details: sanitizeRichHtml(item.details),
    })),
    projects: resume.projects.map((item) => ({
      ...item,
      description: sanitizeRichHtml(item.description),
    })),
    customData: Object.fromEntries(
      Object.entries(resume.customData).map(([sectionId, items]) => [
        sectionId,
        items.map((item) => ({
          ...item,
          description: sanitizeRichHtml(item.description),
        })),
      ])
    ),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const isOptionalBoolean = (value: unknown): value is boolean | undefined =>
  value === undefined || typeof value === "boolean";

const isOptionalString = (value: unknown): value is string | undefined =>
  value === undefined || typeof value === "string";

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

function isSafeImageSource(value: string): boolean {
  if (!value) return true;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(value)) return true;
  if (value.startsWith("/") && !value.startsWith("//")) return true;

  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

const BASIC_FIELD_KEYS = new Set<keyof BasicInfo>([
  "birthDate",
  "name",
  "title",
  "email",
  "phone",
  "location",
  "icons",
  "employementStatus",
  "photo",
  "photoConfig",
  "fieldOrder",
  "customFields",
  "githubUseName",
  "githubContributionsVisible",
  "layout",
]);

const DISPLAYABLE_BASIC_FIELD_KEYS = new Set<keyof BasicInfo>([
  "birthDate",
  "name",
  "title",
  "email",
  "phone",
  "location",
  "employementStatus",
]);

function isPhotoConfig(value: unknown): value is PhotoConfig {
  if (!isRecord(value)) return false;
  return (
    isFiniteNumber(value.width) &&
    value.width >= 24 &&
    value.width <= 200 &&
    isFiniteNumber(value.height) &&
    value.height >= 24 &&
    value.height <= 200 &&
    ["1:1", "4:3", "3:4", "16:9", "custom"].includes(
      value.aspectRatio as string
    ) &&
    ["none", "medium", "full", "custom"].includes(
      value.borderRadius as string
    ) &&
    isFiniteNumber(value.customBorderRadius) &&
    value.customBorderRadius >= 0 &&
    value.customBorderRadius <= 100 &&
    isOptionalBoolean(value.visible)
  );
}

function isBasicField(value: unknown): value is BasicFieldType {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.key === "string" &&
    BASIC_FIELD_KEYS.has(value.key as keyof BasicInfo) &&
    typeof value.label === "string" &&
    (value.type === undefined ||
      ["date", "textarea", "text", "editor"].includes(value.type as string)) &&
    typeof value.visible === "boolean" &&
    (value.custom === undefined || typeof value.custom === "boolean")
  );
}

function isCustomField(value: unknown): value is CustomFieldType {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.label === "string" &&
    typeof value.value === "string" &&
    isOptionalString(value.icon) &&
    isOptionalBoolean(value.visible) &&
    (value.custom === undefined || typeof value.custom === "boolean")
  );
}

function isBasicInfo(value: unknown): value is BasicInfo {
  if (!isRecord(value)) return false;
  const icons = value.icons;
  return (
    typeof value.birthDate === "string" &&
    typeof value.name === "string" &&
    typeof value.title === "string" &&
    typeof value.email === "string" &&
    typeof value.phone === "string" &&
    typeof value.location === "string" &&
    isRecord(icons) &&
    Object.values(icons).every((icon) => typeof icon === "string") &&
    typeof value.employementStatus === "string" &&
    typeof value.photo === "string" &&
    isSafeImageSource(value.photo) &&
    isPhotoConfig(value.photoConfig) &&
    Array.isArray(value.customFields) &&
    value.customFields.every(isCustomField) &&
    typeof value.githubUseName === "string" &&
    typeof value.githubContributionsVisible === "boolean" &&
    (value.fieldOrder === undefined ||
      (Array.isArray(value.fieldOrder) && value.fieldOrder.every(isBasicField))) &&
    (value.layout === undefined ||
      ["left", "center", "right"].includes(value.layout as string))
  );
}

function isEducation(value: unknown): value is Education {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.school === "string" &&
    typeof value.major === "string" &&
    typeof value.degree === "string" &&
    typeof value.startDate === "string" &&
    typeof value.endDate === "string" &&
    isOptionalString(value.gpa) &&
    isOptionalString(value.description) &&
    isOptionalBoolean(value.visible)
  );
}

function isExperience(value: unknown): value is Experience {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.company === "string" &&
    typeof value.position === "string" &&
    typeof value.date === "string" &&
    typeof value.details === "string" &&
    isOptionalBoolean(value.visible)
  );
}

function isProject(value: unknown): value is Project {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.role === "string" &&
    typeof value.date === "string" &&
    typeof value.description === "string" &&
    typeof value.visible === "boolean" &&
    isOptionalString(value.link)
  );
}

function isCustomItem(value: unknown): value is CustomItem {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.subtitle === "string" &&
    typeof value.dateRange === "string" &&
    typeof value.description === "string" &&
    typeof value.visible === "boolean"
  );
}

function isMenuSection(value: unknown): value is MenuSection {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.icon === "string" &&
    typeof value.enabled === "boolean" &&
    isFiniteNumber(value.order)
  );
}

const GLOBAL_SETTING_KEYS = [
  "themeColor",
  "fontFamily",
  "baseFontSize",
  "pagePadding",
  "paragraphSpacing",
  "lineHeight",
  "sectionSpacing",
  "headerSize",
  "subheaderSize",
  "useIconMode",
  "centerSubtitle",
] as const;

function isGlobalSettings(value: unknown): value is GlobalSettings {
  if (!isRecord(value)) return false;
  return GLOBAL_SETTING_KEYS.every((key) => {
    const setting = value[key];
    if (setting === undefined) return true;
    if (["themeColor", "fontFamily"].includes(key)) {
      return typeof setting === "string";
    }
    if (["useIconMode", "centerSubtitle"].includes(key)) {
      return typeof setting === "boolean";
    }
    if (!isFiniteNumber(setting)) return false;
    const ranges: Partial<Record<typeof key, [number, number]>> = {
      baseFontSize: [8, 48],
      pagePadding: [0, 100],
      paragraphSpacing: [0, 100],
      lineHeight: [1, 3],
      sectionSpacing: [0, 100],
      headerSize: [8, 64],
      subheaderSize: [8, 64],
    };
    const range = ranges[key];
    return !range || (setting >= range[0] && setting <= range[1]);
  });
}

export function isResumeData(value: unknown): value is ResumeData {
  if (!isRecord(value)) return false;

  const customData = value.customData;
  const customDataIsValid =
    isRecord(customData) &&
    Object.values(customData).every(
      (items) => Array.isArray(items) && items.every(isCustomItem)
    );

  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.title === "string" &&
    typeof value.createdAt === "string" &&
    !Number.isNaN(Date.parse(value.createdAt)) &&
    typeof value.updatedAt === "string" &&
    !Number.isNaN(Date.parse(value.updatedAt)) &&
    (value.templateId === null ||
      value.templateId === undefined ||
      typeof value.templateId === "string") &&
    isBasicInfo(value.basic) &&
    typeof value.skillContent === "string" &&
    Array.isArray(value.education) &&
    value.education.every(isEducation) &&
    Array.isArray(value.experience) &&
    value.experience.every(isExperience) &&
    Array.isArray(value.projects) &&
    value.projects.every(isProject) &&
    customDataIsValid &&
    typeof value.activeSection === "string" &&
    (value.draggingProjectId === null ||
      typeof value.draggingProjectId === "string") &&
    Array.isArray(value.menuSections) &&
    value.menuSections.every(isMenuSection) &&
    isGlobalSettings(value.globalSettings)
  );
}
