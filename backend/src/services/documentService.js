const path = require("path");
const pdfParse = require("pdf-parse");

const MAX_EXTRACTED_CHARS = 500000;

async function extractDocumentText(file, rawContent) {
  if (!file) {
    const text = (rawContent || "").trim();
    if (!text) {
      const err = new Error("Study material content cannot be empty.");
      err.statusCode = 400;
      throw err;
    }
    return {
      text,
      fileType: "note",
      fileName: "",
      pageCount: 1,
    };
  }

  const ext = path.extname(file.originalname || "").toLowerCase();
  if (ext === ".pdf") {
    let parsed;
    try {
      parsed = await pdfParse(file.buffer);
    } catch {
      const err = new Error(
        "Could not parse the uploaded PDF. Please ensure it is a valid, unencrypted PDF file."
      );
      err.statusCode = 400;
      throw err;
    }

    const text = (parsed.text || "").replace(/\r\n/g, "\n").trim();
    if (!text) {
      const err = new Error("Uploaded PDF contains no extractable text.");
      err.statusCode = 400;
      throw err;
    }
    if (text.length > MAX_EXTRACTED_CHARS) {
      const err = new Error("Extracted PDF text exceeds the 500,000 character limit.");
      err.statusCode = 400;
      throw err;
    }
    return {
      text,
      fileType: "pdf",
      fileName: file.originalname,
      pageCount: Math.max(1, Number(parsed.numpages) || 1),
    };
  }

  if (file.buffer.includes(0)) {
    const err = new Error("Uploaded text file appears to contain binary data.");
    err.statusCode = 400;
    throw err;
  }

  const text = file.buffer.toString("utf8").replace(/\r\n/g, "\n").trim();
  if (!text) {
    const err = new Error("Uploaded document is empty.");
    err.statusCode = 400;
    throw err;
  }
  if (text.length > MAX_EXTRACTED_CHARS) {
    const err = new Error("Uploaded document exceeds the 500,000 character limit.");
    err.statusCode = 400;
    throw err;
  }

  return {
    text,
    fileType: ext === ".md" ? "md" : "txt",
    fileName: file.originalname,
    pageCount: 1,
  };
}

function splitTextIntoChunks(text, { chunkSize = 800, overlap = 120, pageCount = 1 } = {}) {
  const normalized = (text || "").replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  if (normalized.length <= chunkSize) {
    return [{ chunkIndex: 0, pageNumber: 1, text: normalized }];
  }

  const chunks = [];
  let start = 0;
  let chunkIndex = 0;
  const totalLen = normalized.length;

  while (start < totalLen) {
    let end = Math.min(start + chunkSize, totalLen);
    if (end < totalLen) {
      const lastSpace = normalized.lastIndexOf(" ", end);
      if (lastSpace > start + Math.floor(chunkSize * 0.5)) {
        end = lastSpace;
      }
    }

    const slice = normalized.slice(start, end).trim();
    if (slice) {
      const progressRatio = start / totalLen;
      const pageNumber = Math.min(pageCount, Math.max(1, Math.floor(progressRatio * pageCount) + 1));
      chunks.push({
        chunkIndex,
        pageNumber,
        text: slice,
      });
      chunkIndex += 1;
    }

    if (end >= totalLen) break;
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}

module.exports = { extractDocumentText, splitTextIntoChunks, MAX_EXTRACTED_CHARS };
