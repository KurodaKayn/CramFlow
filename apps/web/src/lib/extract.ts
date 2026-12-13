export async function extract(file: File) {
  const ext = file.name.toLowerCase();
  if (ext.endsWith(".json") || ext.endsWith(".csv")) return file.text();
  if (ext.endsWith(".docx")) {
    const mammoth = (await import("mammoth/mammoth.browser")).default;
    return (
      await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
    ).value;
  }
  if (ext.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    const rows = await readSheet(file);
    return rows
      .map((row) =>
        row
          .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
          .join(","),
      )
      .join("\n");
  }
  if (ext.endsWith(".pdf")) {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = (
      await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ).default;
    const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
    try {
      const doc = await task.promise;
      let text = "";
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        text +=
          (await page.getTextContent()).items
            .map((x) => ("str" in x ? x.str : ""))
            .join(" ") + "\n";
      }
      return text;
    } finally {
      await task.destroy();
    }
  }
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("chi_sim+eng");
  try {
    return (await worker.recognize(file)).data.text;
  } finally {
    await worker.terminate();
  }
}
