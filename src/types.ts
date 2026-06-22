export interface ChaseLog {
  id: string;
  documentName: string;
  tone: string;
  sentAt: string;
  emailSubject: string;
  emailBody: string;
  smsText: string;
}

export interface FinancialMetrics {
  projectedRevenue: number;
  projectedNetIncome: number;
  qbiDeductionPotential: number;
  section179Potential: number;
  rdTaxCreditPotential: number;
  cashFlowForecast: number[];
}

export interface Client {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  industry: string;
  onboardingProgress: number; // 0 - 100
  outstandingDocuments: string[];
  chaseHistory: ChaseLog[];
  financialMetrics: FinancialMetrics;
}

export interface DocumentLog {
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
