export const aiFileTypes =
  ".docx,.pdf,.txt,.md,.csv,.json,image/png,image/jpeg,image/webp";

async function pdfText(data: ArrayBuffer) {
  const [pdf, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdf.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdf.getDocument({ data });
  try {
    const document = await task.promise;
    const pages: string[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const { items } = await page.getTextContent();
      const parts: string[] = [];
      for (const item of items) {
        if ("str" in item) {
          parts.push(item.str);
          if (item.hasEOL) parts.push("\n");
        }
      }
      pages.push(parts.join("").trim());
      page.cleanup();
    }
    return pages.join("\n\n");
  } finally {
    await task.destroy();
  }
}

export async function extractDocumentText(file: File) {
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!aiFileTypes.split(",").includes(extension))
    throw new Error("import.unsupported_file");
  let text: string;
  try {
    if (extension === ".docx") {
      const { default: mammoth } = await import("mammoth");
      const result = await mammoth.extractRawText({
        arrayBuffer: await file.arrayBuffer(),
      });
      text = result.value;
    } else if (extension === ".pdf") {
      text = await pdfText(await file.arrayBuffer());
    } else {
      text = await file.text();
    }
  } catch {
    throw new Error("import.document_read_error");
  }
  return text.trim();
}
