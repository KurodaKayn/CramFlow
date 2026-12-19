export async function extract(file: File) {
  if (/\.(json|csv)$/i.test(file.name)) return file.text();
  if (!file.type.startsWith("image/")) throw new Error("banks.import.fileHint");
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("chi_sim+eng");
  try {
    return (await worker.recognize(file)).data.text;
  } finally {
    await worker.terminate();
  }
}
