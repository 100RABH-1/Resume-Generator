const pdfParse = require("pdf-parse")
const mammoth = require("mammoth")
const { generateInterviewReport, generateResumePdf } = require("../services/ai.service")
const interviewReportModel = require("../models/interviewReport.model")




/**
 * @description Controller to generate interview report based on user self description, resume and job description.
 */
async function generateInterViewReportController(req, res) {

    const { selfDescription, jobDescription, title, jobTitle } = req.body

    const resolvedJobDescription = (jobDescription || "").trim()
    if (!resolvedJobDescription) {
        return res.status(400).json({
            message: "Job description is required (send as 'jobDescription')."
        })
    }

    const resolvedSelfDescription = (selfDescription || "").trim()

    if (!req.file && !resolvedSelfDescription) {
        return res.status(400).json({
            message: "Either a resume file (field 'resume') or 'selfDescription' is required."
        })
    }

    // Title is required by the DB schema. If the client doesn't send it,
    // derive a reasonable fallback from the job description.
    const resolvedTitle = (title || jobTitle || "").trim() ||
        resolvedJobDescription.split("\n").find(Boolean)?.slice(0, 80)?.trim() ||
        "Untitled Position"

    let resumeFileForAi = null

    let resumeText = ""
    if (req.file?.buffer) {
        const mime = (req.file.mimetype || "").toLowerCase()
        const name = (req.file.originalname || "").toLowerCase()

        // Prefer "magic bytes" over mimetype/extension (these are often wrong on Windows).
        const b = req.file.buffer
        const isPdfMagic = b.length >= 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 // %PDF
        const isZipMagic = b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04 // PK..

        const isPdf = isPdfMagic || mime === "application/pdf" || name.endsWith(".pdf")
        const isDocx = isZipMagic || mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || name.endsWith(".docx")
        const aiMimeType = isPdf ? "application/pdf"
            : isDocx ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                : null

        try {
            if (isPdf) {
                const parsed = await pdfParse(req.file.buffer)
                resumeText = parsed.text || ""
            } else if (isDocx) {
                const result = await mammoth.extractRawText({ buffer: req.file.buffer })
                resumeText = result.value || ""
            } else {
                return res.status(400).json({
                    message: "Unsupported resume file type. Please upload a PDF or DOCX."
                })
            }
        } catch (err) {
            // If local parsing fails (scanned PDF / encrypted / corrupted),
            // fall back to letting Gemini read the original file directly.
            if (aiMimeType) {
                resumeFileForAi = {
                    mimeType: aiMimeType,
                    data: req.file.buffer.toString("base64")
                }
                resumeText = ""
            } else if (resolvedSelfDescription) {
                resumeText = ""
            } else {
                return res.status(400).json({
                    message: "Unable to read the uploaded resume. Please upload a valid PDF/DOCX or provide 'selfDescription'."
                })
            }
        }
    }

    if (!resumeText.trim() && !resolvedSelfDescription && !resumeFileForAi) {
        return res.status(400).json({
            message: "Could not extract text from the resume file. Please upload a text-based PDF/DOCX or provide 'selfDescription'."
        })
    }

    let interViewReportByAi
    try {
        interViewReportByAi = await generateInterviewReport({
            title: resolvedTitle,
            resume: resumeText,
            selfDescription: resolvedSelfDescription,
            jobDescription: resolvedJobDescription,
            resumeFile: resumeFileForAi
        })
    } catch (err) {
        return res.status(502).json({
            message: "AI service failed to generate interview report. Please try again.",
        })
    }

    let interviewReport
    try {
        interviewReport = await interviewReportModel.create({
            user: req.user.id,
            resume: resumeText,
            selfDescription: resolvedSelfDescription,
            ...interViewReportByAi,
            // Ensure required schema fields are always present and stable
            title: resolvedTitle,
            jobDescription: resolvedJobDescription
        })
    } catch (err) {
        if (err?.name === "ValidationError") {
            return res.status(400).json({
                message: err.message
            })
        }
        throw err
    }

    res.status(201).json({
        message: "Interview report generated successfully.",
        interviewReport
    })

}

/**
 * @description Controller to get interview report by interviewId.
 */
async function getInterviewReportByIdController(req, res) {

    const { interviewId } = req.params

    const interviewReport = await interviewReportModel.findOne({ _id: interviewId, user: req.user.id })

    if (!interviewReport) {
        return res.status(404).json({
            message: "Interview report not found."
        })
    }

    res.status(200).json({
        message: "Interview report fetched successfully.",
        interviewReport
    })
}


/** 
 * @description Controller to get all interview reports of logged in user.
 */
async function getAllInterviewReportsController(req, res) {
    const interviewReports = await interviewReportModel.find({ user: req.user.id }).sort({ createdAt: -1 }).select("-resume -selfDescription -jobDescription -__v -technicalQuestions -behavioralQuestions -skillGaps -preparationPlan")

    res.status(200).json({
        message: "Interview reports fetched successfully.",
        interviewReports
    })
}


/**
 * @description Controller to generate resume PDF based on user self description, resume and job description.
 */
async function generateResumePdfController(req, res) {
    const { interviewReportId } = req.params

    const interviewReport = await interviewReportModel.findById(interviewReportId)

    if (!interviewReport) {
        return res.status(404).json({
            message: "Interview report not found."
        })
    }

    const { resume, jobDescription, selfDescription } = interviewReport

    const pdfBuffer = await generateResumePdf({ resume, jobDescription, selfDescription })

    res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename=resume_${interviewReportId}.pdf`
    })

    res.send(pdfBuffer)
}

module.exports = { generateInterViewReportController, getInterviewReportByIdController, getAllInterviewReportsController, generateResumePdfController }