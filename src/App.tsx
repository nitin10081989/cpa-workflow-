import React, { useState, useEffect } from "react";
import { 
  Building2, 
  UploadCloud, 
  CheckCircle2, 
  AlertTriangle, 
  FileText, 
  Send, 
  Sparkles, 
  TrendingUp, 
  Users, 
  RefreshCw, 
  ArrowRight, 
  Clock, 
  HelpCircle, 
  ChevronRight, 
  Mail, 
  MessageSquare,
  BadgeAlert,
  Percent,
  Check,
  Zap,
  DollarSign
} from "lucide-react";
import { Client, DocumentLog } from "./types";

export default function App() {
  // Current Persona: "CPA" or "CLIENT"
  const [persona, setPersona] = useState<"CPA" | "CLIENT">("CPA");
  
  // Clients and Document Logs State (Loaded from server /api/state)
  const [clients, setClients] = useState<Client[]>([]);
  const [logs, setLogs] = useState<DocumentLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  
  // State for selected client in CPA view
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  
  // State for custom simulation forms
  const [activeChaseDocument, setActiveChaseDocument] = useState<string>("");
  const [chaseTone, setChaseTone] = useState<"gentle" | "urgent" | "advisory">("advisory");
  const [isGeneratingChase, setIsGeneratingChase] = useState<boolean>(false);
  const [generatedChaseDraft, setGeneratedChaseDraft] = useState<{
    emailSubject: string;
    emailBody: string;
    smsText: string;
  } | null>(null);
  const [triggerSuccessMsg, setTriggerSuccessMsg] = useState<string>("");

  // Client view interactive state
  const [activeClientPortalId, setActiveClientPortalId] = useState<string>("client-1");
  const [selectedPredefinedDoc, setSelectedPredefinedDoc] = useState<string>("1099-NEC");
  const [customDocName, setCustomDocName] = useState<string>("");
  const [customDocText, setCustomDocText] = useState<string>("");
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadSuccess, setUploadSuccess] = useState<boolean>(false);
  const [newlyParsedLog, setNewlyParsedLog] = useState<DocumentLog | null>(null);

  // Presentation Mock Behavior States
  const [ocrUploadStates, setOcrUploadStates] = useState<Record<string, { loading: boolean; success: boolean }>>({});
  const [requestedDocInput, setRequestedDocInput] = useState<string>("");
  const [isRequestingDoc, setIsRequestingDoc] = useState<boolean>(false);

  // Status metrics
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [advisorTargetCompanyId, setAdvisorTargetCompanyId] = useState<string>("client-1");

  // Fetch full state from server
  const fetchState = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/state");
      const data = await res.json();
      if (data.clients && data.ingestionLogs) {
        setClients(data.clients);
        setLogs(data.ingestionLogs);
        
        // Auto-select first client if none selected
        if (!selectedClient && data.clients.length > 0) {
          setSelectedClient(data.clients[0]);
        } else if (selectedClient) {
          // Keep current selection fresh
          const fresher = data.clients.find((c: Client) => c.id === selectedClient.id);
          if (fresher) setSelectedClient(fresher);
        }
      }
    } catch (err) {
      console.error("Failed to load backend state", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchState();
  }, []);

  // Sync selected Client if activeClientPortalId changes (so testing feels connected)
  useEffect(() => {
    const matching = clients.find(c => c.id === activeClientPortalId);
    if (matching && persona === "CLIENT") {
      // Just ensure selected client is aligned
    }
  }, [activeClientPortalId, clients, persona]);

  // Reset demo back to baseline state
  const handleResetState = async () => {
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setClients(data.clients);
        setLogs(data.ingestionLogs);
        const match = data.clients.find((c: Client) => c.id === selectedClient?.id) || data.clients[0];
        setSelectedClient(match);
        setGeneratedChaseDraft(null);
        setNewlyParsedLog(null);
        setUploadSuccess(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Trigger Gemini smart chase generator
  const handleGenerateChase = async () => {
    if (!selectedClient) return;
    const documentToChase = activeChaseDocument || selectedClient.outstandingDocuments[0] || "General Financial Dossier";
    
    try {
      setIsGeneratingChase(true);
      setTriggerSuccessMsg("");
      const res = await fetch("/api/generate-chase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClient.id,
          documentName: documentToChase,
          tone: chaseTone
        })
      });
      const data = await res.json();
      if (data.success) {
        setGeneratedChaseDraft(data.draft);
        // Refresh state to reflect the sent chase log
        fetchState();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsGeneratingChase(false);
    }
  };

  // Simulated dispatch of the generated email/SMS template
  const handleSendChase = () => {
    setTriggerSuccessMsg(`Successfully dispatched to ${selectedClient?.contactName} via SendGrid and Twilio Node nodes.`);
    setTimeout(() => {
      setTriggerSuccessMsg("");
      setGeneratedChaseDraft(null);
    }, 5000);
  };

  // Upload document simulator
  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeClient = clients.find(c => c.id === activeClientPortalId);
    if (!activeClient) return;

    try {
      setIsUploading(true);
      setUploadSuccess(false);
      
      let payload: any = {
        clientId: activeClientPortalId,
      };

      if (customDocName) {
        payload.documentName = customDocName;
        payload.textContent = customDocText || `Simulated custom OCR parsed text for ${customDocName}. Total liabilities offset is compliant.`;
      } else {
        payload.predefinedTemplate = selectedPredefinedDoc;
      }

      const res = await fetch("/api/upload-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (data.success) {
        setUploadSuccess(true);
        setNewlyParsedLog(data.newLog);
        setCustomDocName("");
        setCustomDocText("");
        
        // Refresh local clients list
        fetchState();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsUploading(false);
    }
  };

  // Trigger interactive Mock OCR Upload for presentation
  const handleOcrMockUpload = (clientId: string, docName: string) => {
    const key = `${clientId}|${docName}`;
    setOcrUploadStates(prev => ({
      ...prev,
      [key]: { loading: true, success: false }
    }));
    
    setTimeout(() => {
      setOcrUploadStates(prev => ({
        ...prev,
        [key]: { loading: false, success: true }
      }));
    }, 2000);
  };

  // Submit requested document name of CPA view
  const handleRequestDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient || !requestedDocInput.trim()) return;

    try {
      setIsRequestingDoc(true);
      const res = await fetch("/api/request-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClient.id,
          documentName: requestedDocInput.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        // Refresh local state!
        await fetchState();
        setRequestedDocInput("");
      }
    } catch (err) {
      console.error("Failed to request document", err);
    } finally {
      setIsRequestingDoc(false);
    }
  };

  const fallbackClient: Client = {
    id: "loading",
    name: "Loading Entity Workspace...",
    contactName: "N/A",
    email: "",
    phone: "",
    industry: "Specialty Service",
    onboardingProgress: 0,
    outstandingDocuments: [],
    chaseHistory: [],
    financialMetrics: {
      projectedRevenue: 0,
      projectedNetIncome: 0,
      qbiDeductionPotential: 0,
      section179Potential: 0,
      rdTaxCreditPotential: 0,
      cashFlowForecast: [0, 0, 0, 0, 0, 0],
    },
  };

  const activePortalClient = clients.find(c => c.id === activeClientPortalId) || clients[0] || fallbackClient;
  const advisorClient = clients.find(c => c.id === advisorTargetCompanyId) || clients[0] || fallbackClient;

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 font-sans text-slate-900 border border-slate-200">
      
      {/* Top Application Header */}
      <header id="app-header" className="h-16 bg-indigo-950 text-white flex items-center justify-between px-6 border-b border-indigo-900 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-indigo-500 rounded flex items-center justify-center font-bold text-xl tracking-tighter text-white shadow">
            C
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold tracking-tight text-base">Vanguard CPA Hub</span>
              <span className="text-[9px] text-indigo-300 font-mono tracking-widest bg-indigo-900/60 px-1.5 py-0.5 border border-indigo-800 rounded uppercase">
                Workflow Engine v2.4
              </span>
            </div>
            <p className="text-[10px] text-indigo-300 -mt-0.5">Interactive Client Portal & US Firm Advisory Center</p>
          </div>
        </div>

        {/* Dynamic Pitch Switcher / Persona Toggle */}
        <div id="persona-toggle-container" className="flex items-center bg-indigo-900/50 rounded-full p-1 border border-indigo-800 self-center">
          <button
            id="cpa-view-toggle"
            onClick={() => setPersona("CPA")}
            className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full transition-all duration-200 ${
              persona === "CPA" 
                ? "bg-indigo-500 text-white shadow-md scale-102" 
                : "text-indigo-200 hover:text-white hover:bg-indigo-900/40"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            CPA Dashboard View
          </button>
          <button
            id="client-view-toggle"
            onClick={() => setPersona("CLIENT")}
            className={`flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full transition-all duration-200 ${
              persona === "CLIENT" 
                ? "bg-indigo-500 text-white shadow-md scale-102" 
                : "text-indigo-200 hover:text-white hover:bg-indigo-900/40"
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            Client Portal View
          </button>
        </div>

        {/* Lead Account Detail */}
        <div className="hidden md:flex items-center gap-3">
          <button 
            onClick={handleResetState} 
            title="Reset Workflow State" 
            className="p-1.5 text-indigo-300 hover:text-white hover:bg-indigo-900 rounded-lg transition-colors border border-indigo-800/60"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          
          <div className="text-right">
            <p className="text-xs font-semibold text-white">Nitin Singhal</p>
            <p className="text-[9px] text-indigo-300 uppercase tracking-widest italic font-mono">Lead Tax Partner</p>
          </div>
          <div className="w-8 h-8 rounded-full bg-indigo-800 text-indigo-200 flex items-center justify-center font-bold border border-indigo-700 text-xs">
            N
          </div>
        </div>
      </header>

      {/* Main Workspace Frame */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        
        {/* ========================================================================================= */}
        {/* VIEW 1: CPA DASHBOARD VIEW */}
        {/* ========================================================================================= */}
        {persona === "CPA" && (
          <div className="flex-1 flex flex-col overflow-auto p-4 space-y-4">
            
            {/* Real-time Status Alert / Banner */}
            <div className="bg-white border-l-4 border-indigo-500 p-3 rounded shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div>
                <p className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  Active Firm Stream Controller
                </p>
                <p className="text-xs text-slate-500">
                  Manage real USA business entities, view automatic GAAP extraction, trigger interactive Gemini-drafted chases, and generate tax advisory memos.
                </p>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono font-semibold bg-slate-100 px-3 py-1.5 rounded text-indigo-950 border border-slate-200">
                <span>ACTIVE CLIENTS: {clients.length}</span>
                <span className="text-slate-300">|</span>
                <span>CHASES SENT: {clients.reduce((acc, c) => acc + c.chaseHistory.length, 0)}</span>
              </div>
            </div>

            {/* Main CPA Grid */}
            <div className="grid grid-cols-12 gap-4">
              
              {/* Box A: KPI Panels */}
              <div className="col-span-12 grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Pending Document Requests</span>
                    <p className="text-2xl font-bold text-indigo-950 mt-1">
                      {clients.reduce((acc, c) => acc + c.outstandingDocuments.length, 0)}
                    </p>
                  </div>
                  <div className="mt-2 text-[10px] text-rose-500 font-medium flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
                    <span>Awaiting partner review and client uploads</span>
                  </div>
                </div>

                <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Average Onboarding Progress</span>
                    <p className="text-2xl font-bold text-indigo-950 mt-1">
                      {clients.length > 0 ? Math.round(clients.reduce((a, b) => a + b.onboardingProgress, 0) / clients.length) : 0}%
                    </p>
                  </div>
                  <div className="mt-2 text-[10px] text-emerald-600 font-medium flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>Onboarding target set to 95% within 14 days</span>
                  </div>
                </div>

                <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-amber-500 uppercase tracking-widest block">High-Value AI Flagged</span>
                    <p className="text-2xl font-bold text-amber-600 mt-1">
                      {logs.filter(l => l.status === "Flagged").length} Items
                    </p>
                  </div>
                  <div className="mt-2 text-[10px] text-slate-500 font-medium">
                    Auto-matched with duplicate card logs
                  </div>
                </div>

                <div className="bg-indigo-50/70 p-3.5 rounded-lg border border-indigo-100 shadow-sm flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest block">Identified Advisory Tax Savings</span>
                    <p className="text-2xl font-bold text-indigo-950 mt-1 font-mono">
                      ${((clients.reduce((acc, c) => acc + c.financialMetrics.qbiDeductionPotential + c.financialMetrics.section179Potential + c.financialMetrics.rdTaxCreditPotential, 0))/1000).toFixed(0)}K
                    </p>
                  </div>
                  <div className="mt-2 text-[10px] text-indigo-600 font-bold flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>Real-time tax opportunity mapping</span>
                  </div>
                </div>
              </div>

              {/* Box B: Operational Command Center Table (Client Progress Track) */}
              <div className="col-span-12 lg:col-span-8 bg-white rounded-lg border border-slate-200 shadow-sm flex flex-col overflow-hidden">
                <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-indigo-950 uppercase tracking-wider">CPA Client Workflow Console</h3>
                    <p className="text-[10px] text-slate-500 mt-0.5">Real-time status of US business clients, entity setup, & tax document completion</p>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="text-[11px] font-medium border border-slate-200 rounded p-1 text-slate-600 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="">All Industries</option>
                      <option value="Food">Food & Beverage</option>
                      <option value="Transportation">Logistics & Transportation</option>
                      <option value="Digital">Digital Marketing</option>
                    </select>
                    <button 
                      onClick={fetchState} 
                      className="p-1 text-indigo-600 hover:bg-indigo-50 rounded" 
                      title="Sync Data"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100/55 border-b border-slate-200 text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        <th className="p-3">US Business Client</th>
                        <th className="p-3">Primary Contact</th>
                        <th className="p-3">Industry Segments</th>
                        <th className="p-3 text-center">Outstanding Files</th>
                        <th className="p-3">Onboarding Completion</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="text-xs divide-y divide-slate-100">
                      {clients
                        .filter(c => !statusFilter || c.industry.includes(statusFilter) || c.name.includes(statusFilter))
                        .map((c) => {
                          const isSel = selectedClient?.id === c.id;
                          return (
                            <tr 
                              key={c.id} 
                              onClick={() => {
                                setSelectedClient(c);
                                setGeneratedChaseDraft(null);
                                if (c.outstandingDocuments.length > 0) {
                                  setActiveChaseDocument(c.outstandingDocuments[0]);
                                } else {
                                  setActiveChaseDocument("");
                                }
                              }}
                              className={`cursor-pointer transition-colors ${
                                isSel ? "bg-indigo-50/80 hover:bg-indigo-50" : "hover:bg-slate-50/70"
                              }`}
                            >
                              <td className="p-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-2.5 h-2.5 rounded bg-indigo-600"></div>
                                  <div>
                                    <p className="font-semibold text-slate-900">{c.name}</p>
                                    <p className="text-[10px] text-slate-400 font-mono">ID: {c.id}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="p-3">
                                <p className="font-medium text-slate-700">{c.contactName}</p>
                                <p className="text-[10px] text-slate-400">{c.email}</p>
                              </td>
                              <td className="p-3">
                                <span className="bg-slate-100 text-slate-600 text-[10px] px-2 py-0.5 rounded font-mono border border-slate-200/50">
                                  {c.industry}
                                </span>
                              </td>
                              <td className="p-3 text-center">
                                {c.outstandingDocuments.length > 0 ? (
                                  <span className="font-bold text-rose-500 bg-rose-50 border border-rose-100 text-[11px] px-2 py-0.5 rounded-full">
                                    {c.outstandingDocuments.length} requested
                                  </span>
                                ) : (
                                  <span className="font-medium text-emerald-600 bg-emerald-50 border border-emerald-100 text-[11px] px-2 py-0.5 rounded-full flex items-center justify-center gap-1 w-fit mx-auto">
                                    <Check className="w-3 h-3" /> Balanced
                                  </span>
                                )}
                              </td>
                              <td className="p-3">
                                <div className="w-full max-w-[120px]">
                                  <div className="flex justify-between text-[9px] font-bold text-slate-500 mb-0.5">
                                    <span>Progress</span>
                                    <span>{c.onboardingProgress}%</span>
                                  </div>
                                  <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                                    <div 
                                      className="bg-emerald-500 h-full rounded-full transition-all duration-500" 
                                      style={{ width: `${c.onboardingProgress}%` }}
                                    ></div>
                                  </div>
                                </div>
                              </td>
                              <td className="p-3 text-right">
                                <button className="bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-semibold px-2.5 py-1 rounded shadow-sm inline-flex items-center gap-1">
                                  Select Client <ChevronRight className="w-3 h-3" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>

                {/* Outstanding items overview of currently selected client */}
                {selectedClient && (
                  <div className="p-4 bg-slate-50 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                        Missing Paperwork List for <span className="text-indigo-600">{selectedClient.name}</span>
                      </h4>
                      {selectedClient.outstandingDocuments.length > 0 ? (
                        <div className="space-y-1.5">
                          {selectedClient.outstandingDocuments.map((doc, idx) => (
                            <div 
                              key={idx} 
                              className="flex items-center gap-2 p-1.5 bg-white border border-slate-200 rounded text-xs text-slate-700 font-medium hover:border-indigo-400 transition-colors"
                            >
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span className="truncate">{doc}</span>
                              <button 
                                onClick={() => {
                                  setActiveChaseDocument(doc);
                                  setGeneratedChaseDraft(null);
                                }}
                                className="ml-auto text-[9px] bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded hover:bg-indigo-100"
                              >
                                Target This
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-4 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded text-xs flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          <span>No missing documents detected. Great compliance health!</span>
                        </div>
                      )}

                      {/* CPA Interaction communication Box: Ask client for a document */}
                      <form onSubmit={handleRequestDocument} className="mt-4 pt-4 border-t border-slate-200">
                        <label className="block text-[10.5px] font-bold text-indigo-950 uppercase tracking-widest mb-1.5 flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
                          Ask client for a document
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="e.g. IRS Scheduled K-1, Q2 Inventory Valuation"
                            value={requestedDocInput}
                            onChange={(e) => setRequestedDocInput(e.target.value)}
                            className="flex-1 text-xs border border-slate-200 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white font-medium shadow-sm"
                          />
                          <button
                            type="submit"
                            disabled={isRequestingDoc || !requestedDocInput.trim()}
                            className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white font-bold px-3 py-1.5 rounded text-xs transition-all shadow-sm flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {isRequestingDoc ? (
                              <RefreshCw className="w-3 h-3 animate-spin" />
                            ) : (
                              <Send className="w-3 h-3 text-white" />
                            )}
                            Send
                          </button>
                        </div>
                      </form>
                    </div>

                    <div>
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                        Client Contact Details
                      </h4>
                      <div className="bg-white border border-slate-200 p-3 rounded text-xs space-y-1">
                        <p><span className="text-slate-400">Primary Partner:</span> <strong className="text-slate-800">{selectedClient.contactName}</strong></p>
                        <p><span className="text-slate-400">Email Server:</span> <span className="font-mono text-indigo-600">{selectedClient.email}</span></p>
                        <p><span className="text-slate-400">Phone Network:</span> <span className="font-mono">{selectedClient.phone}</span></p>
                        <p><span className="text-slate-400">Industry Sector:</span> <strong className="text-slate-700">{selectedClient.industry}</strong></p>
                        <p className="pt-1.5 border-t border-slate-100 text-[10px] text-slate-400 italic">
                          Selecting the "Client Portal" view above will let you act as this business.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Box C: Smart-Chase Engine Interface */}
              <div className="col-span-12 lg:col-span-4 bg-white rounded-lg border border-slate-200 shadow-sm p-4 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center pb-2 border-b border-slate-200 mb-3">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      <h3 className="text-xs font-bold text-indigo-950 uppercase tracking-wider">AI Smart-Chase Engine</h3>
                    </div>
                    <span className="bg-indigo-100 text-indigo-700 font-mono text-[9px] font-bold px-2 py-0.5 rounded">
                      GEMINI POWERED
                    </span>
                  </div>

                  {selectedClient ? (
                    <div className="space-y-4">
                      {/* Interactive Selection parameters */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                          1️⃣ SELECT OUTSTANDING DOCUMENT
                        </label>
                        <select
                          value={activeChaseDocument}
                          onChange={(e) => {
                            setActiveChaseDocument(e.target.value);
                            setGeneratedChaseDraft(null);
                          }}
                          className="w-full text-xs border border-slate-200 rounded p-2 bg-slate-50 font-medium text-slate-700"
                        >
                          <option value="">-- Choose file to request --</option>
                          {selectedClient.outstandingDocuments.map((doc, idx) => (
                            <option key={idx} value={doc}>{doc}</option>
                          ))}
                          <option value="General Monthly Accounting Reconciliation">General Monthly Accounting Reconciliation</option>
                          <option value="Form W-9 Taxpayer Certification">Form W-9 Taxpayer Certification</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                          2️⃣ CONTEXTUAL ADVISORY TONE
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { id: "gentle", label: "Gentle Nudge", desc: "Friendly spacer" },
                            { id: "urgent", label: "Urgent Compliance", desc: "Highlight IRS fines" },
                            { id: "advisory", label: "Advisory Value", desc: "Unlock write-offs" },
                          ].map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                setChaseTone(t.id as any);
                                setGeneratedChaseDraft(null);
                              }}
                              className={`p-2 border rounded text-left transition-all ${
                                chaseTone === t.id
                                  ? "border-indigo-600 bg-indigo-50 text-indigo-950 shadow-sm"
                                  : "border-slate-200 hover:border-slate-300 text-slate-600 bg-white"
                              }`}
                            >
                              <p className="text-xs font-bold">{t.label}</p>
                              <p className="text-[9px] text-slate-400 leading-none mt-0.5">{t.desc}</p>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Action buttons */}
                      <button
                        onClick={handleGenerateChase}
                        disabled={isGeneratingChase}
                        className="w-full bg-indigo-600 hover:bg-slate-900 disabled:bg-slate-200 text-white font-bold p-2.5 rounded text-xs flex items-center justify-center gap-2 transition-all shadow"
                      >
                        {isGeneratingChase ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            Drafting personalized notification with Gemini...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                            Compose Real-Time Chase Copy
                          </>
                        )}
                      </button>

                      {/* Display Results */}
                      {generatedChaseDraft && (
                        <div className="mt-4 space-y-3 bg-slate-50 p-3 rounded border border-indigo-100">
                          <p className="text-[10px] font-bold text-indigo-800 uppercase tracking-widest flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
                            Generated Communication Preview
                          </p>

                          {/* Email preview */}
                          <div className="bg-white p-2.5 rounded border border-slate-200/80">
                            <div className="flex gap-2 text-[10px] border-b pb-1 mb-1.5">
                              <span className="font-bold text-slate-400">EMAIL SUBJECT:</span>
                              <span className="text-slate-800 font-semibold truncate">{generatedChaseDraft.emailSubject}</span>
                            </div>
                            <pre className="text-[10px] text-slate-600 font-sans whitespace-pre-wrap max-h-40 overflow-y-auto leading-relaxed">
                              {generatedChaseDraft.emailBody}
                            </pre>
                          </div>

                          {/* SMS preview */}
                          <div className="bg-indigo-950 text-indigo-100 p-2.5 rounded-lg border border-indigo-900">
                            <div className="flex items-center gap-1 mb-1">
                              <MessageSquare className="w-3 h-3 text-emerald-400" />
                              <span className="text-[9px] font-bold uppercase tracking-widest text-indigo-300 font-sans">Custom Advisor SMS (Twilio Outbox)</span>
                            </div>
                            <p className="text-[10px] font-mono leading-tight">{generatedChaseDraft.smsText}</p>
                          </div>

                          {/* Trigger simulated notifications */}
                          <button
                            onClick={handleSendChase}
                            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold p-2 rounded text-xs uppercase shadow flex items-center justify-center gap-2"
                          >
                            <Send className="w-3 h-3" /> Execute Real-world Dispatch
                          </button>
                        </div>
                      )}

                      {triggerSuccessMsg && (
                        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded font-medium text-xs text-center animate-pulse">
                          {triggerSuccessMsg}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic text-center py-6">Select a client on the left grid matrix to configure smart-chase emails.</p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 mt-4">
                  <div className="bg-slate-50 rounded p-2 flex items-center justify-between text-[10px] text-slate-400">
                    <span>Twilio Gateway: CONNECTED</span>
                    <span>SendGrid SMTP: ACTIVE</span>
                  </div>
                </div>
              </div>

              {/* Box D: AI Ingestion Log Stream */}
              <div className="col-span-12 lg:col-span-6 bg-slate-900 text-slate-300 rounded-lg border border-slate-800 shadow-xl p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100 font-mono">
                        AI Ingestion Engine: Audit Log Streams
                      </h3>
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono">Real-time status tracking</span>
                  </div>

                  <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
                    {logs.map((log) => {
                      const isNewUpload = newlyParsedLog?.id === log.id;
                      return (
                        <div 
                          key={log.id} 
                          className={`border-l-3 pl-3 p-2 bg-slate-950/60 rounded ${
                            isNewUpload ? "border-emerald-400 bg-indigo-950/20" : ""
                          } ${
                            log.status === "Flagged" ? "border-rose-500" : "border-indigo-500"
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="text-[11px] font-mono font-bold text-slate-100">
                                {log.documentName}
                              </p>
                              <p className="text-[10px] text-slate-500 font-mono">
                                Client: {log.clientName} | Size: {log.fileSize}
                              </p>
                            </div>
                            <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full ${
                              log.status === "Flagged" 
                                ? "bg-rose-950 text-rose-300 border border-rose-800" 
                                : "bg-indigo-950 text-indigo-300 border border-indigo-800"
                            }`}>
                              {log.status.toUpperCase()}
                            </span>
                          </div>

                          <div className="mt-2 space-y-1">
                            <p className="text-[10px] text-slate-300 bg-slate-900/80 p-1.5 rounded leading-relaxed">
                              <strong className="text-slate-400">Extracted Entity:</strong> <span className="text-indigo-300">{log.extractedType}</span>
                              <br />
                              <strong className="text-slate-400">Context:</strong> {log.summary}
                            </p>
                          </div>

                          {/* Line items mapped under GAAP */}
                          {log.items && log.items.length > 0 && (
                            <div className="mt-2">
                              <p className="text-[9px] uppercase tracking-wider font-bold text-slate-500 font-sans mb-1">GAAP Accounts Mapping</p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px] font-mono bg-slate-950 p-1.5 rounded">
                                {log.items.map((item, idx) => (
                                  <div key={idx} className="flex justify-between items-center text-slate-400 border-b border-slate-900 pb-0.5">
                                    <span>{item.label}:</span>
                                    <span className="text-slate-100 font-semibold">{item.value} <span className="text-[8px] text-slate-500">({item.category})</span></span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Anomalies section */}
                          {log.anomalies && log.anomalies.length > 0 && (
                            <div className="mt-2 bg-rose-950/30 border border-rose-900/50 p-2 rounded">
                              <p className="text-[9px] font-mono text-rose-400 font-bold uppercase tracking-wider flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 text-rose-400" />
                                Audit Warning & Anomalies Checked
                              </p>
                              <ul className="list-disc pl-3 text-[10px] text-rose-300 space-y-1 leading-snug mt-1">
                                {log.anomalies.map((anom, idx) => (
                                  <li key={idx}>{anom}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* High-Ticket Advisory Opportunities */}
                          {log.advisorySavings && log.advisorySavings.length > 0 && (
                            <div className="mt-2 bg-indigo-950/60 border border-indigo-900 p-2 rounded">
                              <p className="text-[9px] font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
                                <Sparkles className="w-3 h-3 text-amber-400 fill-amber-400" />
                                Interactive Advisor Deductions Found
                              </p>
                              <ul className="list-disc pl-3 text-[10px] text-slate-250 space-y-1 italic leading-relaxed mt-1">
                                {log.advisorySavings.map((sav, idx) => (
                                  <li key={idx} className="text-indigo-200">{sav}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 mt-4 text-[9px] text-slate-500 font-mono text-right italic">
                  OCR Engine synced with local server cache. Automatic mapping complies with IRS Pub 535.
                </div>
              </div>

              {/* Box E: Advisory Analytics Tab */}
              <div className="col-span-12 lg:col-span-6 bg-white rounded-lg border border-slate-200 shadow-sm p-4 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-3 border-b border-slate-100 pb-2">
                    <div>
                      <h3 className="text-xs font-bold text-indigo-950 uppercase tracking-wider flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4 text-emerald-500" />
                        Advisory Analytics & Strategic Modeling
                      </h3>
                      <p className="text-[10px] text-slate-500 mt-0.5">High-ticket strategy dashboard for consulting preparation</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-400">Target Corp:</span>
                      <select 
                        value={advisorTargetCompanyId}
                        onChange={(e) => setAdvisorTargetCompanyId(e.target.value)}
                        className="text-[11px] font-bold border border-slate-200 rounded p-1 bg-slate-50"
                      >
                        {clients.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Forecast Chart */}
                    <div className="border border-slate-100 p-2.5 rounded bg-slate-50/50">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                        6-Month Operating Cash Inflow
                      </p>
                      
                      {/* Interactive CSS SVG bar container */}
                      <div className="h-32 flex items-end gap-2 pt-2 border-b border-r border-slate-200/60 pb-1 pr-1 bg-white p-2 rounded">
                        {advisorClient.financialMetrics.cashFlowForecast.map((val, idx) => {
                          const maxVal = Math.max(...advisorClient.financialMetrics.cashFlowForecast);
                          const pct = (val / maxVal) * 100;
                          const labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
                          return (
                            <div key={idx} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                              <span className="text-[8px] font-bold text-slate-400 font-mono">${(val / 1000).toFixed(0)}k</span>
                              <div 
                                className="w-full bg-indigo-500/80 rounded-t hover:bg-emerald-500 hover:scale-105 transition-all cursor-pointer relative group"
                                style={{ height: `${pct * 0.65}%` }}
                              >
                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 bg-slate-900 text-white font-mono text-[8.5px] px-1 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-20">
                                  Cash: ${val.toLocaleString()}
                                </div>
                              </div>
                              <span className="text-[9px] font-extrabold text-slate-500 font-mono tracking-tight">{labels[idx]}</span>
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-[9.5px] text-slate-400 italic text-center mt-2 leading-tight">
                        Hover over custom bars to preview liquid funds forecasts.
                      </p>
                    </div>

                    {/* Tax Mitigation Deductions Table */}
                    <div className="space-y-3">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        Custom Tax Arbitrage Strategies
                      </p>
                      
                      <div className="space-y-2">
                        <div className="flex justify-between items-center p-2 rounded bg-indigo-50/70 border border-indigo-100">
                          <div>
                            <p className="text-xs font-bold text-indigo-900">Qualified Business Income (QBI)</p>
                            <p className="text-[9.5px] text-slate-500">Sec. 199A Pass-Through Advantage</p>
                          </div>
                          <span className="text-[11px] font-mono font-bold text-indigo-700">
                            ${advisorClient.financialMetrics.qbiDeductionPotential.toLocaleString()} Potential
                          </span>
                        </div>

                        <div className="flex justify-between items-center p-2 rounded bg-indigo-50/70 border border-indigo-100">
                          <div>
                            <p className="text-xs font-bold text-indigo-900">Capital Asset Section 179</p>
                            <p className="text-[9.5px] text-slate-500">Accelerated immediate setup expensing</p>
                          </div>
                          <span className="text-[11px] font-mono font-bold text-indigo-700">
                            ${advisorClient.financialMetrics.section179Potential.toLocaleString()} Potential
                          </span>
                        </div>

                        <div className="flex justify-between items-center p-2 rounded bg-indigo-50/70 border border-indigo-100">
                          <div>
                            <p className="text-xs font-bold text-indigo-900">Federal R&D Tax Credit</p>
                            <p className="text-[9.5px] text-slate-500">Software, logistics, and design lab offsets</p>
                          </div>
                          <span className="text-[11px] font-mono font-bold text-indigo-700">
                            ${advisorClient.financialMetrics.rdTaxCreditPotential.toLocaleString()} Potential
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 bg-slate-50 p-3 rounded border border-slate-200/80 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                  <p className="text-[10px] text-slate-700 font-medium">
                    <span className="font-bold text-indigo-700">Advisory Proposal:</span> Recommend filing Section 179 depreciations inside current fiscal tax quarter to capture Year-1 benefits.
                  </p>
                  <button 
                    onClick={() => alert(`Generated Advisory Memo for ${advisorClient.name} with expected savings computed at $${(advisorClient.financialMetrics.qbiDeductionPotential + advisorClient.financialMetrics.section179Potential + advisorClient.financialMetrics.rdTaxCreditPotential).toLocaleString()}.\nReady for integration on Form 1040 Schedule C / Form 1120-S.`)} 
                    className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-[9px] px-2 py-1 rounded inline-flex items-center gap-1.5 self-end tracking-wider"
                  >
                    Generate Executive PDF Memo
                  </button>
                </div>
              </div>

            </div> {/* Close Main Grid */}

          </div>
        )}

        {/* ========================================================================================= */}
        {/* VIEW 2: CLIENT PORTAL VIEW */}
        {/* ========================================================================================= */}
        {persona === "CLIENT" && (
          <div className="flex-1 flex flex-col overflow-auto p-4 space-y-4">
            
            {/* Quick selector of which business you want to simulate */}
            <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div>
                <label className="text-[10px] font-bold text-indigo-900 uppercase tracking-widest block mb-0.5">
                  PRESENTATION SHORTCUT: SWITCH CLIENT PORTAL IDENTITY
                </label>
                <div className="flex flex-wrap gap-2">
                  {clients.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setActiveClientPortalId(c.id);
                        setUploadSuccess(false);
                        setNewlyParsedLog(null);
                      }}
                      className={`px-3 py-1.5 rounded text-xs font-semibold transition-all ${
                        activeClientPortalId === c.id 
                          ? "bg-indigo-600 text-white shadow-sm" 
                          : "bg-slate-150 text-slate-700 hover:bg-slate-200 border border-slate-200"
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[9px] font-mono text-slate-400">Current Simulation Entity</span>
                <p className="text-xs font-bold text-slate-800">{activePortalClient.name}</p>
                <p className="text-[10.5px] text-emerald-500 font-semibold">{activePortalClient.industry}</p>
              </div>
            </div>

            {/* Client Portal Main Grid */}
            <div className="grid grid-cols-12 gap-4">
              
              {/* Left Column: Missing Paperwork checklist & progress */}
              <div className="col-span-12 lg:col-span-6 bg-white rounded-lg border border-slate-200 shadow-sm p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 mb-4">
                    <div>
                      <h3 className="text-xs font-bold text-indigo-950 uppercase tracking-wider">
                        Compliance Dashboard: Tax Document Checklist
                      </h3>
                      <p className="text-[10px] text-slate-500 mt-0.5">Items currently requested by lead accountant Nitin Singhal</p>
                    </div>
                    <span className="bg-amber-100 text-amber-800 font-semibold text-[10px] px-2.5 py-1 rounded-full border border-amber-200 flex items-center gap-1 animate-pulse">
                      <Clock className="w-3 h-3" /> Chase Active
                    </span>
                  </div>

                  <div className="space-y-3">
                    {/* Onboarding progress meter */}
                    <div className="bg-slate-50 border border-slate-200 p-3 rounded">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-bold text-slate-700">Compliance & File Audit Rating</span>
                        <span className="text-xs font-mono font-bold text-indigo-600">{activePortalClient.onboardingProgress}% Secure</span>
                      </div>
                      <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                        <div 
                          className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                          style={{ width: `${activePortalClient.onboardingProgress}%` }}
                        ></div>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1.5 leading-snug">
                        Upload the requested missing records below to feed our client-side extraction model. Once received, the accountant sees results instantly in their command center.
                      </p>
                    </div>

                    <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-4">Required Documents Awaiting Transmission</h4>
                    
                    {activePortalClient.outstandingDocuments.length > 0 ? (
                      <div className="space-y-2">
                        {activePortalClient.outstandingDocuments.map((doc, idx) => {
                          const docKey = `${activePortalClient.id}|${doc}`;
                          const state = ocrUploadStates[docKey];
                          
                          return (
                            <div 
                              key={idx} 
                              className={`p-3 rounded-lg border flex flex-col sm:flex-row justify-between sm:items-center gap-3 transition-colors ${
                                state?.success 
                                  ? "border-emerald-250 bg-emerald-50/50" 
                                  : "border-rose-100 bg-rose-50/50"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                {state?.success ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                                ) : (
                                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                                )}
                                <div>
                                  <p className={`text-xs font-semibold ${state?.success ? "text-emerald-900 line-through" : "text-rose-900"}`}>{doc}</p>
                                  <p className="text-[9.5px] text-slate-500">
                                    {state?.success ? "Document securely parsed and indexed in workspace" : "Urgent tax filings depending on this item"}
                                  </p>
                                </div>
                              </div>
                              
                              <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                                {state?.loading ? (
                                  <div className="flex items-center gap-1 text-[11px] font-mono font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded border border-indigo-200">
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                    <span>AI Scanning...</span>
                                  </div>
                                ) : state?.success ? (
                                  <span className="bg-emerald-150 text-emerald-800 font-bold text-[10px] px-2.5 py-1 rounded border border-emerald-250 flex items-center gap-1 shadow-sm">
                                    ✅ Received via OCR
                                  </span>
                                ) : (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleOcrMockUpload(activePortalClient.id, doc)}
                                      className="px-2.5 py-1 text-[10.5px] font-bold bg-indigo-600 hover:bg-slate-900 text-white rounded transition-all cursor-pointer flex items-center gap-1 shadow-sm hover:scale-102"
                                    >
                                      <UploadCloud className="w-3 h-3" />
                                      Upload
                                    </button>
                                    <span className="bg-rose-100 text-rose-700 font-bold text-[9px] uppercase px-1.5 py-0.5 rounded tracking-wide border border-rose-200 animate-pulse">
                                      Chasing
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-6 text-center bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-lg">
                        <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto mb-2" />
                        <h4 className="font-bold text-xs">All requirements satisfied!</h4>
                        <p className="text-[10px] text-emerald-600 mt-0.5">Your tax filing is currently under audit preparation.</p>
                      </div>
                    )}

                    {/* Chase History list logs */}
                    {activePortalClient.chaseHistory && activePortalClient.chaseHistory.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-slate-100">
                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Firm Communications Received</h4>
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {activePortalClient.chaseHistory.map((item) => (
                            <div key={item.id} className="p-2.5 rounded bg-slate-50 border border-slate-200">
                              <div className="flex justify-between items-center mb-1 text-[10px]">
                                <span className="font-bold text-indigo-700">TYPE: Reminders Issued</span>
                                <span className="text-slate-400 font-mono italic">{new Date(item.sentAt).toLocaleTimeString()}</span>
                              </div>
                              <p className="text-[11px] font-bold text-slate-800">{item.emailSubject}</p>
                              <p className="text-[10px] text-slate-600 mt-1 font-mono italic p-1 bg-white border rounded">
                                {item.smsText}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 mt-4 text-[10px] text-slate-400 flex justify-between">
                  <span>Authorized Secure Session</span>
                  <span>SSL 256-bit Encrypted</span>
                </div>
              </div>

              {/* Right Column: Interactive Smart Upload Zone */}
              <div className="col-span-12 lg:col-span-6 bg-white rounded-lg border border-slate-200 shadow-sm p-4 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center pb-2 border-b border-slate-200 mb-4">
                    <div>
                      <h3 className="text-xs font-bold text-indigo-950 uppercase tracking-wider">
                        Smart Upload Node & Interactive Scanner
                      </h3>
                      <p className="text-[10px] text-slate-500 mt-0.5">Transmit compliance docs, W-2s, receipts, or statement PDFs</p>
                    </div>
                    <span className="bg-emerald-100 text-emerald-800 font-mono text-[9px] font-bold px-2 py-0.5 rounded">
                      AUTO OCR PARSED
                    </span>
                  </div>

                  <form onSubmit={handleUploadDocument} className="space-y-4">
                    
                    {/* Method A: Select realistic tax document from presentation library */}
                    <div>
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                        METHOD A: PICK REAL-WORLD DEMO DOCUMENT TO INGEST
                      </p>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {[
                          { id: "1099-NEC", label: "Form 1099-NEC", desc: "Contract contractor payout logs" },
                          { id: "Merchant", label: "Stripe Merchant Statement", desc: "Gross processing revenues & card fees" },
                          { id: "Bank", label: "Bank checking statement", desc: "Corporate statement files with transactions" },
                        ].map((doc) => (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => {
                              setSelectedPredefinedDoc(doc.id);
                              setCustomDocName(""); // clear custom to swap methods
                            }}
                            className={`p-2.5 rounded-lg text-left border transition-all ${
                              selectedPredefinedDoc === doc.id && !customDocName
                                ? "border-indigo-600 bg-indigo-50 text-indigo-950 shadow-sm"
                                : "border-slate-200 hover:border-slate-300 bg-white text-slate-600"
                            }`}
                          >
                            <FileText className="w-4 h-4 text-indigo-600 mb-1" />
                            <p className="text-xs font-bold">{doc.label}</p>
                            <p className="text-[9px] text-slate-400 leading-tight mt-0.5">{doc.desc}</p>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between py-1 bg-slate-100 text-slate-400 rounded text-center text-[10px] font-mono">
                      <span className="h-px bg-slate-200 flex-1 mx-3"></span>
                      <span>OR DEFINE CUSTOM DATA DECK</span>
                      <span className="h-px bg-slate-200 flex-1 mx-3"></span>
                    </div>

                    {/* Method B: Type in custom OCR code to pass into Gemini */}
                    <div>
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        METHOD B: TYPE CUSTOM AUDIT COMPLIANCE RECORD
                      </p>
                      <input
                        type="text"
                        placeholder="e.g. Staples_Purchase_Receipt_Chair.pdf"
                        value={customDocName}
                        onChange={(e) => {
                          setCustomDocName(e.target.value);
                          setSelectedPredefinedDoc(""); // swap to custom
                        }}
                        className="w-full text-xs border border-slate-200 rounded p-2 focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-slate-50 mb-2 font-medium"
                      />
                      <textarea
                        rows={3}
                        placeholder={`Paste raw compliance logs, ledger itemizations, or text snippets. Example:\n"Office Depot Invoice #4920 - 4 Executive Desks, Unit amount $1,200. Total payment: $4,800. Unsigned entry"`}
                        value={customDocText}
                        onChange={(e) => setCustomDocText(e.target.value)}
                        className="w-full text-xs border border-slate-200 rounded p-2 focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-slate-50 font-mono text-slate-700"
                      />
                    </div>

                    {/* Action Upload Trigger */}
                    <div>
                      <button
                        type="submit"
                        disabled={isUploading}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 text-white font-bold p-3 rounded-lg text-xs flex items-center justify-center gap-2 transition-all shadow cursor-pointer uppercase"
                      >
                        {isUploading ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin text-white" />
                            Ingesting data stream & parsing anomalies...
                          </>
                        ) : (
                          <>
                            <UploadCloud className="w-4 h-4 text-white" />
                            Execute Scan & Securely Transmit Log
                          </>
                        )}
                      </button>
                    </div>

                  </form>

                  {/* Upload result panel (interactive highlights) */}
                  {uploadSuccess && newlyParsedLog && (
                    <div className="mt-4 p-3 bg-emerald-50 border border-emerald-250 text-slate-800 rounded-lg space-y-2 animate-fadeIn">
                      <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-xs uppercase">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        File Parsed Successfully!
                      </div>
                      <p className="text-[11px] leading-relaxed">
                        Uploaded file <strong className="font-mono">{newlyParsedLog.documentName}</strong> was mapped with <strong className="text-indigo-700">{newlyParsedLog.extractedType}</strong> guidelines.
                      </p>

                      {newlyParsedLog.anomalies.length > 0 && (
                        <div className="bg-amber-100/70 border border-amber-200 p-2 rounded text-[10px] text-amber-900 mt-1">
                          <strong className="block font-bold">⚠️ Warning flags raised for CPA attention:</strong>
                          <ul className="list-disc pl-3 text-[10px] space-y-0.5">
                            {newlyParsedLog.anomalies.map((a, idx) => <li key={idx}>{a}</li>)}
                          </ul>
                        </div>
                      )}

                      {newlyParsedLog.advisorySavings.length > 0 && (
                        <div className="bg-indigo-50 border border-indigo-250 p-2 rounded text-[10px] text-indigo-900 mt-1">
                          <strong className="block font-bold">💡 Identified Tax Arbitrage Tip:</strong>
                          <ul className="list-disc pl-3 text-[10px] space-y-0.5">
                            {newlyParsedLog.advisorySavings.map((s, idx) => <li key={idx} className="italic text-indigo-950">{s}</li>)}
                          </ul>
                        </div>
                      )}

                      <p className="text-[10px] text-slate-400 italic pt-1 border-t border-slate-200">
                        Swap back to "CPA Dashboard View" on the top selector to see this record in full audit logs!
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 mt-4 text-[10.5px] bg-slate-50 p-2.5 rounded leading-relaxed text-slate-500">
                  <span className="font-bold text-slate-700">💡 Pitch Tip:</span> Select a predefined template option, hit "Execute Scan", verify the instant compliance warning flags, then flip the act-as banner to "CPA Dashboard View" on the top nav menu to verify how the parsed asset populates immediately!
                </div>
              </div>

            </div> {/* Close Portal Grid */}

          </div>
        )}

      </div> {/* Close Workspace frame */}

      {/* Persistent Bottom Status Footer in High Density theme */}
      <footer className="h-8 bg-indigo-950 border-t border-indigo-900 px-6 flex items-center justify-between text-[11px] text-indigo-300 shrink-0 font-mono">
        <div id="footer-db-status" className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> 
            SECURE REPLICA NODE UP
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-indigo-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span> 
            IRS E-FILE FED NODE ACTIVE
          </span>
        </div>
        <div className="text-[10px] italic">
          Encryption Schema: AES-256 GCM | Session State: Live Pitch Environment
        </div>
      </footer>

    </div>
  );
}
