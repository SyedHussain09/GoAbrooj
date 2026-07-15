export interface PdfSection {
  id: string;
  title: string;
  blocks: Array<{
    kind: "paragraph" | "list" | "timeline" | "sources";
    content: string[];
  }>;
}

export interface PdfDocumentModel {
  documentId: string;
  version: number;
  generatedAt: string;
  sourceDataVersion: string;
  displayName: string;
  pageSize: "A4" | "LETTER";
  sections: PdfSection[];
  disclaimer: string;
}

export function validatePdfSections(model: PdfDocumentModel): string[] {
  const errors: string[] = [];
  if (model.sections.length === 0)
    errors.push("At least one section is required.");
  if (
    !model.sections.some((section) =>
      section.blocks.some((block) => block.kind === "sources"),
    )
  ) {
    errors.push("A source appendix is required.");
  }
  if (!model.disclaimer.includes("independent")) {
    errors.push("The independent-platform disclaimer is required.");
  }
  return errors;
}
