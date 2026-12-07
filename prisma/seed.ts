import { PrismaClient } from "@prisma/client";
import { makeSlug } from "../lib/slug";

import { databaseUrl } from "../lib/db-url";
const db = new PrismaClient({ datasources: { db: { url: databaseUrl() } } });

const QUESTIONS: [string, string[], number][] = [
  ["What is 15% of 200?", ["20", "25", "30", "35"], 2],
  ["Which number comes next: 2, 6, 12, 20, ?", ["28", "30", "32", "36"], 1],
  ["Which word is the odd one out?", ["Apple", "Banana", "Carrot", "Mango"], 2],
  ["If all designers are creative, and Asha is a designer, then:", ["Asha is creative", "Asha is not creative", "Cannot be determined"], 0],
  ["A train travels 120 km in 2 hours. What is its average speed?", ["40 km/h", "50 km/h", "60 km/h", "70 km/h"], 2],
  ["Choose the word closest in meaning to 'rapid':", ["Slow", "Quick", "Heavy", "Quiet"], 1],
  ["What is 7 × 8?", ["54", "56", "58", "64"], 1],
  ["Which shape has exactly 5 sides?", ["Hexagon", "Square", "Pentagon", "Triangle"], 2],
  ["If A = 1, B = 2, C = 3, what is the value of A + B + C?", ["5", "6", "7", "9"], 1],
  ["Complete the series: 5, 10, 20, 40, ?", ["60", "70", "80", "100"], 2],
];

const CANDIDATES = [
  ["Priya Sharma", "priya.sharma@example.com"],
  ["Rahul Verma", "rahul.v@example.com"],
  ["Ananya Iyer", "ananya.iyer@example.com"],
];

async function main() {
  const roleName = "3D Artist";
  const existing = await db.role.findUnique({ where: { name: roleName } });
  if (existing) return console.log(`Seed skipped: role "${roleName}" already exists.`);

  const role = await db.role.create({ data: { name: roleName } });
  const bank = await db.questionBank.create({
    data: {
      roleId: role.id, version: 1, durationMinutes: 15, approvedAt: new Date(),
      questions: { create: QUESTIONS.map(([text, options, correctOption], i) => ({ order: i + 1, text, options, correctOption })) },
    },
  });
  const taken = new Set<string>();
  const base = (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  for (const [name, email] of CANDIDATES) {
    const c = await db.candidate.create({ data: { name, email, slug: makeSlug(name, roleName, taken), bankId: bank.id } });
    console.log(`${name} <${email}>  ${base}/t/${c.slug}`);
  }
  console.log(`Seeded role "${roleName}" with ${QUESTIONS.length} questions and ${CANDIDATES.length} candidates.`);
}

main().finally(() => db.$disconnect());
