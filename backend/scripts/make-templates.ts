import * as XLSX from "xlsx";
import { mkdirSync } from "node:fs";

mkdirSync("../frontend/public/templates", { recursive: true });

function write(file: string, rows: (string | number)[][], widths: number[]) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = widths.map((wch) => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  XLSX.writeFile(wb, file);
}

write("../frontend/public/templates/question-bank-template.xlsx", [
  ["Question", "Option A", "Option B", "Option C", "Option D", "Correct Answer"],
  ["What is 15% of 200?", "20", "25", "30", "35", "C"],
  ["Which number comes next: 2, 6, 12, 20, ?", "28", "30", "32", "36", "B"],
  ["Which word is the odd one out?", "Apple", "Banana", "Carrot", "Mango", "C"],
  ["If all designers are creative, and Asha is a designer, then:", "Asha is creative", "Asha is not creative", "Cannot be determined", "", "A"],
], [55, 22, 22, 22, 22, 15]);

write("../frontend/public/templates/candidate-template.xlsx", [
  ["Name", "Email"],
  ["Priya Sharma", "priya.sharma@example.com"],
  ["Rahul Verma", "rahul.v@example.com"],
], [28, 36]);

console.log("Wrote templates to frontend/public/templates/");
