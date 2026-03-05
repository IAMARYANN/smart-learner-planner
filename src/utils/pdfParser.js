/**
 * Extracts text from a PDF file using pdf.js loaded via CDN.
 * Returns array of topic strings.
 */
export async function parseSyllabusPDF(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        // Load pdfjs from CDN if not already loaded
        if (!window.pdfjsLib) {
          await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
          window.pdfjsLib.GlobalWorkerOptions.workerSrc =
            "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        }
        const pdf = await window.pdfjsLib.getDocument({ data: e.target.result }).promise;
        let fullText = "";
        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          fullText += content.items.map(i => i.str).join(" ") + "\n";
        }
        resolve(extractTopics(fullText));
      } catch (err) {
        reject(err);
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src; s.onload = res; s.onerror = rej;
    document.head.appendChild(s);
  });
}

/** Heuristic: extract bullet-like lines or numbered items as topics */
function extractTopics(text) {
  const lines = text.split(/\n|•|·|▪|●/).map(l => l.trim()).filter(Boolean);
  const topics = [];
  for (const line of lines) {
    // Skip very short or very long lines
    if (line.length < 3 || line.length > 80) continue;
    // Skip lines that look like headers/page numbers
    if (/^\d+$/.test(line)) continue;
    // Remove numbering prefix like "1." "2)" "Unit 1:"
    const cleaned = line.replace(/^(\d+[\.\):]?\s*|unit\s*\d+:?\s*)/i, "").trim();
    if (cleaned.length > 3) topics.push(cleaned);
  }
  // Deduplicate and cap at 30
  return [...new Set(topics)].slice(0, 30);
}
