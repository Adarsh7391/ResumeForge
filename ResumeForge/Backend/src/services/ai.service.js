const { GoogleGenAI } = require("@google/genai")
const { z } = require("zod")
const { zodToJsonSchema } = require("zod-to-json-schema")
const puppeteer = require("puppeteer")

let ai;
function getAi() {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY;
    if (!apiKey) throw Object.assign(new Error("AI service is not configured."), { statusCode: 503, retryable: false });
    if (!ai) ai = new GoogleGenAI({ apiKey, timeout: 30_000, maxRetries: 0 });
    return ai;
}

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

async function generateContentWithRetry(options, maxRetries = 2) {
    for (let i = 0; i < maxRetries; i++) {
        try {
            return await getAi().models.generateContent(options);
        } catch (error) {
            console.error(`Gemini API Error (Attempt ${i + 1}/${maxRetries}):`, error.message);
            if (error.retryable === false) throw error;
            const status = Number(error.status || error.statusCode);
            const retryable = [408, 429, 500, 502, 503, 504].includes(status) || /timeout|timed out|unavailable|fetch failed|ECONNRESET|ETIMEDOUT/i.test(error.message || "");
            if (!retryable || i === maxRetries - 1) throw error;
            
            // Wait 3 seconds before retrying if it's a 503 high demand error or timeout
            await new Promise(resolve => setTimeout(resolve, 3000));
        }
    }
}

function cleanSchema(schema) {
    if (!schema) return schema;
    const { $schema, additionalProperties, ...cleaned } = schema;
    return cleaned;
}


const interviewReportSchema = z.object({
    matchScore: z.number().min(0).max(100).describe("A score between 0 and 100 indicating how well the candidate's profile matches the job describe"),
    technicalQuestions: z.array(z.object({
        question: z.string().describe("The technical question can be asked in the interview"),
        intention: z.string().describe("The intention of interviewer behind asking this question"),
        answer: z.string().describe("How to answer this question, what points to cover, what approach to take etc.")
    })).describe("Technical questions that can be asked in the interview along with their intention and how to answer them"),
    behavioralQuestions: z.array(z.object({
        question: z.string().describe("The technical question can be asked in the interview"),
        intention: z.string().describe("The intention of interviewer behind asking this question"),
        answer: z.string().describe("How to answer this question, what points to cover, what approach to take etc.")
    })).describe("Behavioral questions that can be asked in the interview along with their intention and how to answer them"),
    skillGaps: z.array(z.object({
        skill: z.string().describe("The skill which the candidate is lacking"),
        severity: z.enum([ "low", "medium", "high" ]).describe("The severity of this skill gap, i.e. how important is this skill for the job and how much it can impact the candidate's chances")
    })).describe("List of skill gaps in the candidate's profile along with their severity"),
    preparationPlan: z.array(z.object({
        day: z.number().describe("The day number in the preparation plan, starting from 1"),
        focus: z.string().describe("The main focus of this day in the preparation plan, e.g. data structures, system design, mock interviews etc."),
        tasks: z.array(z.string()).describe("List of tasks to be done on this day to follow the preparation plan, e.g. read a specific book or article, solve a set of problems, watch a video etc.")
    })).describe("A day-wise preparation plan for the candidate to follow in order to prepare for the interview effectively"),
    title: z.string().describe("The title of the job for which the interview report is generated"),
})

async function generateInterviewReport({ resume, selfDescription, jobDescription }) {


    const prompt = `You are an expert technical interviewer and career coach.
    Please generate a highly detailed, personalized, and accurate interview preparation report for a candidate.

    CANDIDATE DETAILS:
    Resume: ${resume}
    Self Description: ${selfDescription || "Not provided"}

    TARGET JOB:
    Job Description: ${jobDescription}

    INSTRUCTIONS:
    1. Analyze the candidate's profile against the job description.
    2. Provide a 'matchScore' (0-100) indicating how well they fit the role.
    3. Generate exactly 3 highly relevant 'technicalQuestions' the candidate is likely to be asked based on the job requirements, including the interviewer's intention and a concise model answer.
    4. Generate exactly 2 'behavioralQuestions' tailored to their experience level, with intentions and concise model answers.
    5. Identify 'skillGaps' where the candidate lacks skills required by the job description, assigning a severity (low, medium, high).
    6. Create a highly actionable 3-day 'preparationPlan' focusing on closing the skill gaps and practicing the questions.
    7. Provide a concise 'title' for this report based on the target role.

    Ensure the answers are deeply technical where appropriate and directly related to the provided job description and resume.
    `

    const response = await generateContentWithRetry({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: cleanSchema(zodToJsonSchema(interviewReportSchema)),
        }
    })

    return interviewReportSchema.parse(JSON.parse(response.text))


}



function escapeHtml(value = "") {
    return String(value).replace(/[&<>\"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    })[character]);
}

async function generatePdfFromHtml(htmlContent) {
    const launchOptions = process.env.PUPPETEER_NO_SANDBOX === "true" ? { args: ["--no-sandbox"] } : {};
    const browser = await puppeteer.launch(launchOptions)
    try {
        const page = await browser.newPage();
        await page.setJavaScriptEnabled(false);
        await page.setRequestInterception(true);
        page.on("request", (request) => { request.abort().catch(() => {}); });
        await page.setContent(htmlContent, { waitUntil: "load" })

        const pdfBuffer = await page.pdf({
            format: "A4", margin: {
                top: "20mm",
                bottom: "20mm",
                left: "15mm",
                right: "15mm"
            }
        })

        return pdfBuffer
    } finally {
        await browser.close()
    }
}

function createResumeHtml(resumeData, title = "Resume") {
    const list = (items) => items.length ? `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : "";
    const section = (heading, content) => content ? `<section><h2>${heading}</h2>${content}</section>` : "";
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; script-src 'none';"><style>
      @page { size: A4; margin: 18mm 16mm; } body { font-family: Arial, sans-serif; color: #172033; font-size: 10pt; line-height: 1.4; }
      h1 { font-size: 21pt; margin: 0 0 4pt; } h2 { font-size: 11pt; text-transform: uppercase; border-bottom: 1px solid #9aa9bd; padding-bottom: 3pt; margin: 12pt 0 5pt; }
      p { margin: 3pt 0; } ul { margin: 4pt 0; padding-left: 18pt; } li { margin: 2pt 0; break-inside: avoid; }
    </style></head><body>
      <h1>${escapeHtml(resumeData.name || title || "Resume")}</h1>${resumeData.contact.length ? `<p>${resumeData.contact.map(escapeHtml).join(" · ")}</p>` : ""}
      ${section("Summary", resumeData.summary ? `<p>${escapeHtml(resumeData.summary)}</p>` : "")}
      ${section("Skills", list(resumeData.skills))}${section("Experience", list(resumeData.experience))}
      ${section("Projects", list(resumeData.projects))}${section("Education", list(resumeData.education))}
      ${section("Certifications", list(resumeData.certifications))}
    </body></html>`;
    return html;
}

async function generateResumePdf({ resume, selfDescription, jobDescription, title }) {
    const source = String(resume || selfDescription || "").trim();
    if (!source) throw Object.assign(new Error("The report does not contain resume content to export."), { statusCode: 400 });
    const schema = z.object({
        name: z.string().max(160), contact: z.array(z.string().max(300)).max(8),
        summary: z.string().max(1500), skills: z.array(z.string().max(120)).max(40),
        experience: z.array(z.string().max(1800)).max(12), projects: z.array(z.string().max(1800)).max(12),
        education: z.array(z.string().max(800)).max(8), certifications: z.array(z.string().max(500)).max(12)
    });
    const prompt = `Create a concise, ATS-friendly resume draft for the target role. Return only the requested structured data. Use only facts explicitly present in the candidate source; do not invent names, dates, employers, degrees, metrics, skills, or accomplishments. Preserve uncertainty by omitting unsupported details. You may reorganize and professionally rephrase facts without changing their meaning.\n\nCandidate source:\n${source}\n\nTarget role title: ${String(title || "").slice(0, 160)}\nJob description:\n${String(jobDescription || "").slice(0, 12000)}`;
    const response = await generateContentWithRetry({
        model: GEMINI_MODEL,
        contents: prompt,
        config: { responseMimeType: "application/json", responseSchema: cleanSchema(zodToJsonSchema(schema)) }
    });
    const resumeData = schema.parse(JSON.parse(response.text));
    const html = createResumeHtml(resumeData, title);
    return generatePdfFromHtml(html);
}

module.exports = { generateInterviewReport, generateResumePdf, createResumeHtml, generatePdfFromHtml }
