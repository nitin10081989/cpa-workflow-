import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "16mb" }));

// Initialize Gemini SDK with telemetry user-agent
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;
if (apiKey) {
  ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// -------------------------------------------------------------------------
// IN-MEMORY DATA STORAGE (Acts as live database for both client & CPA views)
// -------------------------------------------------------------------------
interface DocumentLog {
  id: string;
  clientId: string;
  clientName: string;
  documentName: string;
  fileSize: string;
  uploadedAt: string;
  status: "Parsed" | "Flagged" | "Pending";
  extractedType: string;
  summary: string;
  items: Array<{ label: string; value: string; category: string }>;
  anomalies: string[];
  advisorySavings: string[];
}

interface Client {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  industry: string;
  onboardingProgress: number; // 0 to 100
  outstandingDocuments: string[];
  chaseHistory: Array<{
    id: string;
    documentName: string;
    tone: string;
    sentAt: string;
    emailSubject: string;
    emailBody: string;
    smsText: string;
  }>;
  financialMetrics: {
    projectedRevenue: number;
    projectedNetIncome: number;
    qbiDeductionPotential: number;
    section179Potential: number;
    rdTaxCreditPotential: number;
    cashFlowForecast: number[]; // 6 months (Jan to Jun)
  };
}

let clients: Client[] = [
  {
    id: "client-1",
    name: "Cascade Coffee Roasters Inc",
    contactName: "Marcus Vance",
    email: "marcus@cascadecoffeeroasters.com",
    phone: "+1 (206) 555-0142",
    industry: "Specialty Food & Beverage",
    onboardingProgress: 75,
    outstandingDocuments: [
      "Missing Form 1099-NEC (Contractor payment reports)",
      "May Merchant Processing Account Statement",
    ],
    chaseHistory: [],
    financialMetrics: {
      projectedRevenue: 850000,
      projectedNetIncome: 210000,
      qbiDeductionPotential: 42000,
      section179Potential: 25000,
      rdTaxCreditPotential: 0,
      cashFlowForecast: [52000, 58000, 61000, 57000, 63000, 68000],
    },
  },
  {
    id: "client-2",
    name: "Apex Freight Logistics LLC",
    contactName: "Elena Rostova",
    email: "elena.r@apexlogisticstx.com",
    phone: "+1 (512) 555-8831",
    industry: "Transportation & 3PL Logistics",
    onboardingProgress: 45,
    outstandingDocuments: [
      "Q1 Interstate Fuel Tax Agreement (IFTA) Logs",
      "Form 941 Quarterly Tax Return (State & Federal filings)",
    ],
    chaseHistory: [],
    financialMetrics: {
      projectedRevenue: 4200000,
      projectedNetIncome: 790000,
      qbiDeductionPotential: 158000,
      section179Potential: 120000,
      rdTaxCreditPotential: 48000,
      cashFlowForecast: [142000, 155000, 149000, 168000, 172000, 185000],
    },
  },
  {
    id: "client-3",
    name: "Vanguard Creative Group",
    contactName: "Sarah Lin",
    email: "sarah@vanguardagency.nyc",
    phone: "+1 (718) 555-0912",
    industry: "Digital Marketing & Brand Strategy",
    onboardingProgress: 90,
    outstandingDocuments: ["IRS Form 1099-K (Payment platform report)"],
    chaseHistory: [],
    financialMetrics: {
      projectedRevenue: 1350000,
      projectedNetIncome: 450000,
      qbiDeductionPotential: 90000,
      section179Potential: 15000,
      rdTaxCreditPotential: 12000,
      cashFlowForecast: [82000, 89000, 94000, 91000, 98000, 105000],
    },
  },
];

let ingestionLogs: DocumentLog[] = [
  {
    id: "log-1",
    clientId: "client-3",
    clientName: "Vanguard Creative Group",
    documentName: "Form W-9 (Contract Contractor Corp).pdf",
    fileSize: "320 KB",
    uploadedAt: "2026-06-20T14:35:00-07:00",
    status: "Parsed",
    extractedType: "Form W-9 (Request for TIN)",
    summary: "Standard Form W-9 verifying taxpayer ID verification. S-Corporation status is confirmed.",
    items: [
      { label: "Employer Identification Number", value: "XX-XXX4912", category: "Tax Identifier" },
      { label: "Legal Business Name", value: "Vanguard Creative Group Inc", category: "Corporate Identity" },
      { label: "Tax Classification", value: "S-Corporation", category: "Advisory Segment" },
    ],
    anomalies: [],
    advisorySavings: ["S-Corporation tax classification validated. Ready for corporate distribution savings (Form 1120-S)."],
  },
  {
    id: "log-2",
    clientId: "client-1",
    clientName: "Cascade Coffee Roasters Inc",
    documentName: "Equipment Purchase Receipt_Roaster2000.pdf",
    fileSize: "1.4 MB",
    uploadedAt: "2026-06-21T09:12:00-07:00",
    status: "Flagged",
    extractedType: "Capital Asset Invoice",
    summary: "Large industrial roasting equipment purchase invoice amounting to $45,000.00.",
    items: [
      { label: "Line Item: Coffee Roasting System 2000", value: "$45,000.00", category: "Capital Outlay" },
      { label: "Sales Tax Billed", value: "$4,275.00", category: "Capital Tax" },
    ],
    anomalies: [
      "POTENTIAL DUPLICATE WARNING: Same transaction amount ($45,000.00) was scanned on Cascade's corporate card ledger on June 15th.",
      "INCOMPLETE SIGNATURE: Supplier invoice lacks receipt signature confirmation for shipping delivery.",
    ],
    advisorySavings: [
      "HIGH VALUE WRITEOFF: Fully eligible for IRS Section 179 Immediate Depreciation Expensing. Potential direct federal tax savings of $9,450.00 in Year 1.",
      "SALES TAX REFUND OPPORTUNITY: Roast machines qualify as manufacturing equipment exempt from sales tax in Washington State. Submit Form REV 27-0032 to claim a $4,275.00 refund.",
    ],
  },
];

// -------------------------------------------------------------------------
// API ROUTES
// -------------------------------------------------------------------------

// GET API State (retrieve current in-memory CPA/Client state)
app.get("/api/state", (req, res) => {
  res.json({
    clients,
    ingestionLogs,
  });
});

// GET Client by ID (for portal display)
app.get("/api/clients/:id", (req, res) => {
  const client = clients.find((c) => c.id === req.params.id);
  if (!client) {
    res.status(404).json({ error: "Client not found" });
    return;
  }
  res.json(client);
});

// POST Request new outstanding document (CPA Communication Box)
app.post("/api/request-document", (req, res) => {
  const { clientId, documentName } = req.body;
  if (!clientId || !documentName) {
    res.status(400).json({ error: "clientId and documentName are required" });
    return;
  }
  const client = clients.find((c) => c.id === clientId);
  if (!client) {
    res.status(404).json({ error: "Client not found" });
    return;
  }
  // Avoid duplicate outstanding documents
  if (!client.outstandingDocuments.includes(documentName)) {
    client.outstandingDocuments.push(documentName);
  }
  res.json({ success: true, client });
});

// POST Reset live State (for presentation reload purposes)
app.post("/api/reset", (req, res) => {
  clients = [
    {
      id: "client-1",
      name: "Cascade Coffee Roasters Inc",
      contactName: "Marcus Vance",
      email: "marcus@cascadecoffeeroasters.com",
      phone: "+1 (206) 555-0142",
      industry: "Specialty Food & Beverage",
      onboardingProgress: 75,
      outstandingDocuments: [
        "Missing Form 1099-NEC (Contractor payment reports)",
        "May Merchant Processing Account Statement",
      ],
      chaseHistory: [],
      financialMetrics: {
        projectedRevenue: 850000,
        projectedNetIncome: 210000,
        qbiDeductionPotential: 42000,
        section179Potential: 25000,
        rdTaxCreditPotential: 0,
        cashFlowForecast: [52000, 58000, 61000, 57000, 63000, 68000],
      },
    },
    {
      id: "client-2",
      name: "Apex Freight Logistics LLC",
      contactName: "Elena Rostova",
      email: "elena.r@apexlogisticstx.com",
      phone: "+1 (512) 555-8831",
      industry: "Transportation & 3PL Logistics",
      onboardingProgress: 45,
      outstandingDocuments: [
        "Q1 Interstate Fuel Tax Agreement (IFTA) Logs",
        "Form 941 Quarterly Tax Return (State & Federal filings)",
      ],
      chaseHistory: [],
      financialMetrics: {
        projectedRevenue: 4200000,
        projectedNetIncome: 790000,
        qbiDeductionPotential: 158000,
        section179Potential: 120000,
        rdTaxCreditPotential: 48000,
        cashFlowForecast: [142000, 155000, 149000, 168000, 172000, 185000],
      },
    },
    {
      id: "client-3",
      name: "Vanguard Creative Group",
      contactName: "Sarah Lin",
      email: "sarah@vanguardagency.nyc",
      phone: "+1 (718) 555-0912",
      industry: "Digital Marketing & Brand Strategy",
      onboardingProgress: 90,
      outstandingDocuments: ["IRS Form 1099-K (Payment platform report)"],
      chaseHistory: [],
      financialMetrics: {
        projectedRevenue: 1350000,
        projectedNetIncome: 450000,
        qbiDeductionPotential: 90000,
        section179Potential: 15000,
        rdTaxCreditPotential: 12000,
        cashFlowForecast: [82000, 89000, 94000, 91000, 98000, 105000],
      },
    },
  ];
  ingestionLogs = [
    {
      id: "log-1",
      clientId: "client-3",
      clientName: "Vanguard Creative Group",
      documentName: "Form W-9 (Contract Contractor Corp).pdf",
      fileSize: "320 KB",
      uploadedAt: "2026-06-20T14:35:00-07:00",
      status: "Parsed",
      extractedType: "Form W-9 (Request for TIN)",
      summary: "Standard Form W-9 verifying taxpayer ID verification. S-Corporation status is confirmed.",
      items: [
        { label: "Employer Identification Number", value: "XX-XXX4912", category: "Tax Identifier" },
        { label: "Legal Business Name", value: "Vanguard Creative Group Inc", category: "Corporate Identity" },
        { label: "Tax Classification", value: "S-Corporation", category: "Advisory Segment" },
      ],
      anomalies: [],
      advisorySavings: ["S-Corporation tax classification validated. Ready for corporate distribution savings (Form 1120-S)."],
    },
    {
      id: "log-2",
      clientId: "client-1",
      clientName: "Cascade Coffee Roasters Inc",
      documentName: "Equipment Purchase Receipt_Roaster2000.pdf",
      fileSize: "1.4 MB",
      uploadedAt: "2026-06-21T09:12:00-07:00",
      status: "Flagged",
      extractedType: "Capital Asset Invoice",
      summary: "Large industrial roasting equipment purchase invoice amounting to $45,000.00.",
      items: [
        { label: "Line Item: Coffee Roasting System 2000", value: "$45,000.00", category: "Capital Outlay" },
        { label: "Sales Tax Billed", value: "$4,275.00", category: "Capital Tax" },
      ],
      anomalies: [
        "POTENTIAL DUPLICATE WARNING: Same transaction amount ($45,000.00) was scanned on Cascade's corporate card ledger on June 15th.",
        "INCOMPLETE SIGNATURE: Supplier invoice lacks receipt signature confirmation for shipping delivery.",
      ],
      advisorySavings: [
        "HIGH VALUE WRITEOFF: Fully eligible for IRS Section 179 Immediate Depreciation Expensing. Potential direct federal tax savings of $9,450.00 in Year 1.",
        "SALES TAX REFUND OPPORTUNITY: Roast machines qualify as manufacturing equipment exempt from sales tax in Washington State. Submit Form REV 27-0032 to claim a $4,275.00 refund.",
      ],
    },
  ];
  res.json({ success: true, clients, ingestionLogs });
});

// POST Trigger Chase Template (calls Gemini API to craft high-ticket customized chase messages)
app.post("/api/generate-chase", async (req, res) => {
  const { clientId, documentName, tone } = req.body;
  const client = clients.find((c) => c.id === clientId);

  if (!client) {
    res.status(404).json({ error: "Client not found" });
    return;
  }

  const toneInstruction = {
    gentle: "A polite, friendly nudge. Value-first, emphasizing a cooperative workspace.",
    urgent: "Highly professional but extremely urgent compliance alert. Highlight IRS penalties, late-filing fees, or tax extension risk.",
    advisory: "Demonstrating dynamic high-ticket advisory value. Explain how submitting this specific document unlocks thousands of dollars in tax write-offs, R&D credits, or depreciation.",
  }[tone as "gentle" | "urgent" | "advisory"] || "Professional Reminder";

  let draft = {
    emailSubject: `Action Required: Outstanding compliance files from ${client.name}`,
    emailBody: `Dear ${client.contactName},\n\nThis is a standard notification that your document "${documentName}" is currently outstanding in our CPA onboarding pipeline. Please upload it at your earliest convenience so we can secure your filings.\n\nBest regards,\nNitin Singhal\nLead Advisor, Elite CPA Services`,
    smsText: `Hi ${client.contactName}, brief CPA update: we are currently missing your "${documentName}". Please drag & drop it in your portal today!`,
  };

  if (ai) {
    try {
      const prompt = `You are an elite, high-touch USA Certified Public Accountant (CPA) partner.
Draft a highly realistic personalized email and SMS text to the business client contact.
Target Client Name: ${client.name}
Contact Person: ${client.contactName}
Contact Phone: ${client.phone}
Missing Document Requested: ${documentName}
Firm Lead CPA: Nitin Singhal
Tone Profile: ${toneInstruction}

Your response must be a single, raw, valid JSON object without markdown syntax blocks around it, containing exactly the following keys:
"emailSubject": "Draft email subject line",
"emailBody": "Draft email body with clean paragraph spacing and professional signature blocks.",
"smsText": "A concise SMS template (max 150 char) with urgency and action incentive."`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        config: {
          responseMimeType: "application/json",
          systemInstruction: "You are a senior US Accountant crafting advisory-led onboarding communications. Always reply in clean, parsed JSON.",
        },
        contents: prompt,
      });

      if (response && response.text) {
        const textToParse = response.text.trim();
        const parsed = JSON.parse(textToParse);
        if (parsed.emailSubject && parsed.emailBody && parsed.smsText) {
          draft = parsed;
        }
      }
    } catch (err: any) {
      console.warn("Gemini Chase API failed, using benchmark default. Trace:", err.message);
      // Fallback with higher degree of realism based on tone
      if (tone === "urgent") {
        draft.emailSubject = `URGENT COMPLIANCE NOTICE: Outstanding ${documentName} for ${client.name}`;
        draft.emailBody = `Dear ${client.contactName},\n\nWe must urgently obtain your ${documentName} to prevent immediate IRS late-filing penalty structures which accumulate at $220/month per partner. Our state-side tax lock deadline is approaching.\n\nWarm regards,\nNitin Singhal`;
        draft.smsText = `URGENT: ${client.contactName}, we need your ${documentName} today to prevent IRS late penalty fees. Tap your Ledger Portal to instantly upload!`;
      } else if (tone === "advisory") {
        draft.emailSubject = `Tax Advisory Opportunities Identified: ${client.name} Outstanding Files`;
        draft.emailBody = `Dear ${client.contactName},\n\nWe've identified potential write-off offsets and credit alignments associated with your ${documentName}. Submitting this allows us to compute tax deductions and potentially lower your tax bracket liability.\n\nSincerely,\nNitin Singhal`;
        draft.smsText = `CPA Advisory Tip: Uploading your ${documentName} unlocks key tax write-off computations for ${client.name}. Let's maximize savings!`;
      }
    }
  }

  // Record this action in the client's chase history log
  const chaseLog = {
    id: `chase-${Date.now()}`,
    documentName,
    tone: tone.toUpperCase(),
    sentAt: new Date().toISOString(),
    emailSubject: draft.emailSubject,
    emailBody: draft.emailBody,
    smsText: draft.smsText,
  };

  client.chaseHistory.unshift(chaseLog);

  res.json({ success: true, draft, chaseHistory: client.chaseHistory });
});

// POST Upload & parse document (simulates real document scanning with interactive Gemini API integration)
app.post("/api/upload-document", async (req, res) => {
  const { clientId, documentName, textContent, fileContentBase64, predefinedTemplate } = req.body;
  const client = clients.find((c) => c.id === clientId);

  if (!client) {
    res.status(404).json({ error: "Associated CPA Client profile not found." });
    return;
  }

  // Determine standard file sizes and details based on templates or file uploads
  let finalDocName = documentName || "Uploaded_Document.pdf";
  let finalSize = "450 KB";
  let finalStatus: "Flagged" | "Parsed" = "Parsed";
  let finalExtractedType = "General Receipt / Expense Ledger";
  let finalSummary = "Financial documentation uploaded to CPA client space.";
  let finalItems = [{ label: "Scanned File Raw", value: "Custom document successfully parsed.", category: "Audit" }];
  let finalAnomalies: string[] = [];
  let finalAdvisorySavings: string[] = [];

  // If a predefined tax simulation was selected
  if (predefinedTemplate) {
    if (predefinedTemplate === "1099-NEC") {
      finalDocName = "Form_1099_NEC_ApexFreelance.pdf";
      finalSize = "480 KB";
      finalExtractedType = "IRS Form 1099-NEC (Nonemployee Compensation)";
      finalSummary = "Federal Nonemployee compensation reporting for subcontractor contract wages.";
      finalItems = [
        { label: "Payer Name", value: "Apex Freight Logistics LLC", category: "Payer Info" },
        { label: "Nonemployee Compensation (Box 1)", value: "$85,000.00", category: "Taxable Income" },
        { label: "Federal Income Tax Withheld", value: "$0.00", category: "Withholdings" },
      ];
      finalAnomalies = [
        "PAYER TIN CHECK: Taxpayer ID in Box 2 is unverified in the business register.",
        "MISSING SIGNATURE: Recipient signature line is left blank.",
      ];
      finalAdvisorySavings = [
        "CONTRACTOR RECLASSIFICATION SAVINGS: Relocate this $85,000 contractor fee to Section 162 operating expenses and secure Qualified Business Income (QBI) deductions to potentially trim federal liability by up to 20%.",
      ];
      finalStatus = "Flagged";
    } else if (predefinedTemplate === "Merchant") {
      finalDocName = "Stripe_Merchant_Processing_May2026.pdf";
      finalSize = "1.8 MB";
      finalExtractedType = "Merchant Gateway Ledger (Stripe)";
      finalSummary = "May 2026 sales gateway summaries, fees, chargebacks, and active rolling reserves.";
      finalItems = [
        { label: "Gross Receipts", value: "$324,500.00", category: "Revenue Gateway" },
        { label: "Total Transaction Fees (Gateway)", value: "$9,735.00", category: "Merchant Overhead" },
        { label: "Net Payouts Captured", value: "$314,765.00", category: "Liquid Cash" },
      ];
      finalAnomalies = [
        "FEE ANOMALY: Total processing invoice fees calculated at 3.001%, which is statically higher than the contract rate of 2.9% + $0.30.",
      ];
      finalAdvisorySavings = [
        "FINTECH ADVISORY WRITE-OFF: Merchant card processor fees ($9,735.00) are fully tax-deductible. We will catalog these as financial services overhead instead of cost-of-goods-sold.",
      ];
      finalStatus = "Flagged";
    } else if (predefinedTemplate === "Bank") {
      finalDocName = "Corporate_Checking_Statement_May2026.pdf";
      finalSize = "2.1 MB";
      finalExtractedType = "Commercial Banking Statement";
      finalSummary = "Corporate operating checking ledger with monthly micro-deposits, vendor ACH, and commercial card payouts.";
      finalItems = [
        { label: "Starting Balance", value: "$124,000.00", category: "Capital Ledger" },
        { label: "Deposits / Credits", value: "$412,000.00", category: "Cash Inflow" },
        { label: "Withdrawals / Debits", value: "$380,000.00", category: "Cash Outflow" },
        { label: "Ending Statement Balance", value: "$156,000.00", category: "Current Position" },
      ];
      finalAnomalies = [
        "OUTSTANDING CHECK HAZARD: Four outstanding checks issued in Q1 have remained uncashed, totaling $18,400.",
      ];
      finalAdvisorySavings = [
        "WORKING CAPITAL TIP: Cash cushion is hovering at 1.2x. We advise utilizing high-yield commercial accounts or swept treasuries to capture 5.25% APY on excess reserves, producing passive non-operating revenues.",
      ];
      finalStatus = "Parsed";
    }
  }

  // If a custom text or file content base64 is supplied, we tap Gemini to generate real-time parsed insights!
  if (ai && (textContent || fileContentBase64)) {
    try {
      const dataHint = textContent || `[Parsed Base64 content of file ${finalDocName}]`;
      const prompt = `Analyze this tax/financial artifact detail:
FileName: ${finalDocName}
Client: ${client.name} (Industry: ${client.industry})
Content/Snippet: ${dataHint}

Compile the results. You MUST output a single valid raw JSON object. Use exactly the following keys:
"extractedType": "Specific document type parsed (e.g. IRS Form W-2, Expense Invoice, Utility Record, custom descriptor)",
"summary": "Brief summary of the document and its relevance to US business tax auditing.",
"items": [
  {"label": "Label 1", "value": "$Amount or Value", "category": "Categorization segment under GAAP/IRS guidelines"}
],
"anomalies": [
  "Strict warnings about audit risks, duplicate matches, suspicion of rounded numbers, missing compliance fields, un-signed, mismatched math check, etc."
],
"advisorySavings": [
  "High-ticket CPA advisory tips: strategic cashflow suggestions, tax-saving credits (e.g. Section 179 depreciation, R&D credits, state tax refunds, writeoff strategy)."
]`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        config: {
          responseMimeType: "application/json",
          systemInstruction: "You are the primary AI Auditor of a US elite accounting team. Extract strict, realistic IRS-aligned compliance details from raw files, showcasing high-value accounting consultative advice.",
        },
        contents: prompt,
      });

      if (response && response.text) {
        const textToParse = response.text.trim();
        const parsedResult = JSON.parse(textToParse);
        if (parsedResult.extractedType) finalExtractedType = parsedResult.extractedType;
        if (parsedResult.summary) finalSummary = parsedResult.summary;
        if (parsedResult.items) finalItems = parsedResult.items;
        if (parsedResult.anomalies) finalAnomalies = parsedResult.anomalies;
        if (parsedResult.advisorySavings) finalAdvisorySavings = parsedResult.advisorySavings;

        finalStatus = finalAnomalies.length > 0 ? "Flagged" : "Parsed";
      }
    } catch (err: any) {
      console.error("Gemini Scan Error, falling back to safe mock-parse. Trace:", err.message);
      // Let's provide an awesome custom fallback based on whatever term the client specified in their document
      if (finalDocName.toLowerCase().includes("receipt") || finalDocName.toLowerCase().includes("invoice")) {
        finalExtractedType = "Scanned Commercial Expense Receipt";
        finalSummary = "A custom-uploaded cash receipt parsed by Apex AI.";
        finalItems = [
          { label: "Vendor Outpost", value: "Staples Business Depot", category: "Office Assets" },
          { label: "Subtotal Outflow", value: "$1,890.00", category: "Supplies Expense" },
        ];
        finalAnomalies = ["ROUNDED NUMBERS: Exact flat totals suspicious for retail assets. Please supply cashier proof."];
        finalAdvisorySavings = ["RECURRING BENEFIT: Bundle office investments to claim direct deductions of computer electronics under local equipment provisions."];
      }
    }
  }

  // Create the fresh Ingestion Log record
  const newLogId = `log-${Date.now()}`;
  const newLogEntry: DocumentLog = {
    id: newLogId,
    clientId: client.id,
    clientName: client.name,
    documentName: finalDocName,
    fileSize: finalSize,
    uploadedAt: new Date().toISOString(),
    status: finalStatus,
    extractedType: finalExtractedType,
    summary: finalSummary,
    items: finalItems,
    anomalies: finalAnomalies,
    advisorySavings: finalAdvisorySavings,
  };

  ingestionLogs.unshift(newLogEntry);

  // Mark matching document in Outstanding Checklist as cleared!
  // Let's sweep the client's missing items to see if we can resolve one of them
  const matchingIndex = client.outstandingDocuments.findIndex(
    (item) =>
      item.toLowerCase().includes(finalDocName.replace(".pdf", "").replace("_", " ").toLowerCase()) ||
      (predefinedTemplate === "1099-NEC" && item.includes("1099-NEC")) ||
      (predefinedTemplate === "Merchant" && item.includes("Merchant")) ||
      (predefinedTemplate === "Bank" && item.includes("Bank"))
  );

  if (matchingIndex !== -1) {
    client.outstandingDocuments.splice(matchingIndex, 1);
  } else if (client.outstandingDocuments.length > 0) {
    // If none matches perfectly but we uploaded a file, remove the first outstanding document as a simulation!
    client.outstandingDocuments.shift();
  }

  // Increase Onboarding Progress since a document was completed
  client.onboardingProgress = Math.min(100, client.onboardingProgress + 15);

  res.json({
    success: true,
    newLog: newLogEntry,
    clientUpdated: client,
    ingestionLogs,
  });
});

// -------------------------------------------------------------------------
// VITE DEV SERVER / MIDDLEWARE OR STATIC PRODUCTION SERVING
// -------------------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Bind specifically to 0.0.0.0 and PORT 3000
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CPA Workflow Portal Backend listening at http://0.0.0.0:${PORT}`);
  });
}

startServer();
