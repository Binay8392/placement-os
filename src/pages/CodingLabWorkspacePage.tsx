import {getCapgeminiQuestionById} from "@/features/coding-lab/data/capgemini";
import {savePractice,Practice} from "@/features/coding-lab/utils/practice";
import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { PROBLEM_BANK } from "@/features/coding-lab/data/problemBank";
import {
  DebuggingProblem,
  Language,
  ExecutionResult,
  ProblemCategory,
  TestCase,
} from "@/features/coding-lab/types";
import { getExecutionProvider } from "@/features/coding-lab/services/executionProvider";
import { CodeEditor } from "@/features/coding-lab/components/CodeEditor";
import { TestResultsPanel } from "@/features/coding-lab/components/TestResultsPanel";
import { AICoachPanel } from "@/features/coding-lab/components/AICoachPanel";
import { GenerateCodeModal } from "@/features/coding-lab/components/GenerateCodeModal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  ArrowLeft,
  Bug,
  Code2,
  Play,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  BookOpen,
  Terminal,
  Sparkles,
  ChevronDown,
  ChevronRight,
  ListTodo,
  ShieldCheck,
  Maximize2,
  Minimize2,
  FileText,
  Clock,
  RotateCcw,
  Search,
  Copy,
  Check,
  Layers,
  SlidersHorizontal,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useStore } from "@/lib/store";
import { useFirebaseAuth } from "@/hooks/useFirebaseAuth";

const EDGE_CASE_CHECKLIST_ITEMS = [
  { id: "empty", label: "Empty input / 0 length collections" },
  { id: "single", label: "Single element / 1 node / n = 1" },
  { id: "duplicates", label: "Duplicate values & collision entries" },
  { id: "negatives", label: "Negative numbers / negative coordinates" },
  { id: "minmax", label: "Minimum and maximum constraint limits" },
  { id: "sorted", label: "Already sorted or reverse sorted inputs" },
  { id: "overflow", label: "Integer / 32-bit arithmetic overflow" },
  { id: "boundaries", label: "Boundary indices (0, n-1, off-by-one)" },
];

export default function CodingLabWorkspacePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useFirebaseAuth();

  // Filter problems if category query param is present
  const searchParams = new URLSearchParams(location.search);
  const categoryFilter = searchParams.get("category") as ProblemCategory | null;

  const problemList = React.useMemo(() => {
    if (categoryFilter) {
      const filtered = PROBLEM_BANK.filter((p) => p.category === categoryFilter);
      return filtered.length > 0 ? filtered : PROBLEM_BANK;
    }
    return PROBLEM_BANK;
  }, [categoryFilter]);

  const [currentProblemIndex, setCurrentProblemIndex] = useState(()=>Math.max(0,problemList.findIndex(p=>p.id===searchParams.get("problem"))));
  const currentProblem: DebuggingProblem = problemList[currentProblemIndex] || problemList[0];

  const uid=user?.uid||"";
  const pack=getCapgeminiQuestionById(currentProblem.id);
  const draftKey="draft:"+uid+":"+currentProblem.id;
  const attempt=React.useRef<Practice>();
  const [review,setReview]=useState(false);
  const [code, setCode] = useState(currentProblem.buggyCode);
  const [language, setLanguage] = useState<Language>(currentProblem.language);
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [executionResult, setExecutionResult] = useState<ExecutionResult | null>(null);
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [mobileActiveTab, setMobileActiveTab] = useState("problem");
  const [isFocusMode, setIsFocusMode] = useState(false);

  // Custom Test Cases state
  const [customTests, setCustomTests] = useState<TestCase[]>(() => {
    const saved = localStorage.getItem(`preptrack_custom_tests_${uid}_${currentProblem.id}`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // ignore
      }
    }
    return [];
  });

  // Structured Notes state
  const [notesOpen, setNotesOpen] = useState(false);
  const [structuredNotes, setStructuredNotes] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem(`preptrack_notes_${uid}_${currentProblem.id}`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // ignore
      }
    }
    return {};
  });

  // Browse modal & filter state
  const [browseModalOpen, setBrowseModalOpen] = useState(false);
  const [browseSearch, setBrowseSearch] = useState("");
  const [browseCategory, setBrowseCategory] = useState("all");
  const [aiPromptOpen, setAiPromptOpen] = useState(true);
  const [promptCopied, setPromptCopied] = useState(false);

  const handleCopyPrompt = () => {
    if (!currentProblem.aiPromptTemplate) return;
    navigator.clipboard.writeText(currentProblem.aiPromptTemplate);
    setPromptCopied(true);
    toast({ title: "Prompt Copied!", description: "Engineered prompt copied to clipboard." });
    setTimeout(() => setPromptCopied(false), 2000);
  };

  // Edge-case checklist state
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [checkedCases, setCheckedCases] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem(`preptrack_checklist_${uid}_${currentProblem.id}`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // ignore
      }
    }
    return {};
  });

  // Sync code and stored states when problem changes
  useEffect(() => {
    const draft=JSON.parse(localStorage.getItem(draftKey)||"null");
    setCode(draft?.code??currentProblem.buggyCode);
    setLanguage(draft?.language??currentProblem.language);
    setReview(false);
    setExecutionResult(null);

    // Load custom tests
    const savedTests = localStorage.getItem(`preptrack_custom_tests_${uid}_${currentProblem.id}`);
    setCustomTests(savedTests ? JSON.parse(savedTests) : []);

    // Load notes
    const savedNotes = localStorage.getItem(`preptrack_notes_${uid}_${currentProblem.id}`);
    setStructuredNotes(savedNotes ? JSON.parse(savedNotes) : {});

    // Load checklist
    const savedChecklist = localStorage.getItem(`preptrack_checklist_${uid}_${currentProblem.id}`);
    setCheckedCases(savedChecklist ? JSON.parse(savedChecklist) : {});
    const row:Practice={id:crypto.randomUUID(),started:Date.now(),title:currentProblem.title,category:currentProblem.category,
      language:draft?.language??currentProblem.language,seconds:0,runs:0,tests:0,submissions:0,fixes:0,state:"Started"};
    attempt.current=row;
    const finish=()=>{
      row.seconds=Math.round((Date.now()-row.started)/1000);
      if(!row.submissions) row.state="Abandoned";
      savePractice(uid,row);
    };
    window.addEventListener("pagehide",finish);
    return ()=>{window.removeEventListener("pagehide",finish);if(row.runs||row.submissions||Date.now()-row.started>1000)finish()};
  }, [currentProblem,draftKey,uid]);

  const saveDraft=(value:string,lang=language)=>{
    setCode(value);setLanguage(lang);setReview(false);
    if(pack) localStorage.setItem(draftKey+":"+lang,value);
    localStorage.setItem(draftKey,JSON.stringify({code:value,language:lang}));
  };
  const record=(row:Practice,res:ExecutionResult,submit:boolean)=>{
    row.language=language;row.tests+=res.totalTests;
    if(submit){
      row.submissions++;
      row.state=pack?"Needs review":res.status==="ACCEPTED"?"Solved (demo)":"Failed";
      if(row.state==="Solved (demo)")row.fixes++;
    } else row.runs++;
    row.seconds=Math.round((Date.now()-row.started)/1000);
    savePractice(uid,row);
  };

  // Keyboard shortcut: Esc exits focus mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFocusMode) {
        setIsFocusMode(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFocusMode]);

  const handleAddCustomTest = (test: TestCase) => {
    const updated = [...customTests.filter(t=>t.id!==test.id),test];
    setCustomTests(updated);
    localStorage.setItem(`preptrack_custom_tests_${uid}_${currentProblem.id}`, JSON.stringify(updated));
    toast({ title: "Custom test added", description: `Test #${updated.length} ready to run.` });
  };

  const handleDeleteCustomTest = (testId: string) => {
    const updated = customTests.filter((t) => t.id !== testId);
    setCustomTests(updated);
    localStorage.setItem(`preptrack_custom_tests_${uid}_${currentProblem.id}`, JSON.stringify(updated));
  };

  const handleClearCustomTests = () => {
    setCustomTests([]);
    localStorage.removeItem(`preptrack_custom_tests_${uid}_${currentProblem.id}`);
  };

  const handleNoteChange = (stepKey: string, text: string) => {
    const updated = { ...structuredNotes, [stepKey]: text };
    setStructuredNotes(updated);
    localStorage.setItem(`preptrack_notes_${uid}_${currentProblem.id}`, JSON.stringify(updated));
  };

  const handleToggleChecklist = (caseId: string) => {
    const updated = { ...checkedCases, [caseId]: !checkedCases[caseId] };
    setCheckedCases(updated);
    localStorage.setItem(`preptrack_checklist_${uid}_${currentProblem.id}`, JSON.stringify(updated));
  };

  const executionProvider = getExecutionProvider();

  const handleRun = async (selected?:TestCase) => {
    const row=attempt.current!;
    setIsRunning(true);
    try {
      // Run public tests plus any user custom tests
      const testsToRun = selected?[selected]:[...currentProblem.publicTests, ...customTests];
      const res = await executionProvider.run({
        problemId: currentProblem.id,
        code,
        language,
        testCases: testsToRun,
      });
      if(row!==attempt.current)return;
      record(row,res,false);
      setExecutionResult(res);
      setMobileActiveTab("tests");
      if (res.status === "ACCEPTED") {
        toast({
          title: "Demo checks passed",
          description: `All ${res.passedTests} test cases passed. Ready for submission.`,
        });
      } else {
        toast({
          title: "Test Cases Failed",
          description: `${res.passedTests}/${res.totalTests} tests passed. Check test details.`,
          variant: "destructive",
        });
      }
    } catch (err) {
      toast({
        title: "Execution Error",
        description: "Unable to run demo checks.",
        variant: "destructive",
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmit = async () => {
    const row=attempt.current!;
    if(!code.trim()||code.trim()===currentProblem.buggyCode.trim()||Object.values(pack?.codingDetails?.starterCode||{}).some(v=>v.trim()===code.trim())){
      toast({title:"Edit the starter before submitting"});return;
    }
    setIsSubmitting(true);
    try {
      const res = await executionProvider.submit({
        problemId: currentProblem.id,
        code,
        language,
      });
      if(row!==attempt.current)return;
      record(row,res,true);
      setReview(true);
      if(pack){
        const key="preptrack_capg_answers:"+uid;
        localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)||"{}"),[pack.id]:"review"}));
      }
      setExecutionResult(res);
      setMobileActiveTab("tests");

      if (res.status === "ACCEPTED") {
        toast({
          title: "Demo checks passed",
          description: "Demo checks only. Verify your approach and edge cases.",
        });
      } else {
        toast({
          title: `Submission: ${res.status}`,
          description: `Passed ${res.passedTests} of ${res.totalTests} test suites.`,
          variant: "destructive",
        });
      }
    } catch (err) {
      toast({
        title: "Submission failed",
        description: "Unable to process submission.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    saveDraft(pack?.codingDetails?.starterCode?.[language]??currentProblem.buggyCode);
    setExecutionResult(null);
    toast({ title: "Code reset to original buggy template" });
  };

  const handleInsertGeneratedCode = (newCode: string) => {
    saveDraft(newCode);
  };

  const browseFilteredProblems = React.useMemo(() => {
    return PROBLEM_BANK.filter((p) => {
      const q = browseSearch.toLowerCase().trim();
      const matchesSearch =
        q === "" ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        p.category.toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (browseCategory === "all") return true;
      if (browseCategory === "leetcode-medium") return p.tags.includes("LeetCode Medium");
      if (browseCategory === "ai-prompt") return Boolean(p.aiPromptTemplate);
      return p.category === browseCategory;
    });
  }, [browseSearch, browseCategory]);

  const getDifficultyBadge = (diff: string) => {
    switch (diff) {
      case "Easy":
        return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/30">Easy</Badge>;
      case "Medium":
        return <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/30">Medium</Badge>;
      case "Hard":
        return <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/30">Hard</Badge>;
      default:
        return <Badge variant="outline">{diff}</Badge>;
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] bg-background overflow-hidden select-none">
      {review && pack && <div className="p-3 text-sm bg-muted max-h-36 overflow-auto">
        <b>Self-review · </b>{pack.codingDetails?.expectedApproach} {pack.explanation.takeaway}
        <Button size="sm" className="ml-2" onClick={()=>{
          const key="preptrack_capg_answers:"+uid;
          localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)||"{}"),[pack.id]:pack.correctAnswer}));
          attempt.current!.state="Solved (self-review)";
          navigate("/coding-lab/capgemini");
        }}>I verified my solution</Button>
      </div>}
      {/* Top Workspace Header */}
      <header className="flex items-center justify-between flex-wrap gap-2 px-4 py-2 bg-card border-b border-border/50 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/coding-lab")}
            className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground shrink-0"
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            <span className="hidden sm:inline">Coding Lab</span>
          </Button>

          <div className="h-4 w-px bg-border/60 shrink-0" />

          {/* Problem Selector Dropdown */}
          <Select
            value={currentProblem.id}
            onValueChange={(val) => {
              const idx = problemList.findIndex((p) => p.id === val);
              if (idx !== -1) setCurrentProblemIndex(idx);
            }}
          >
            <SelectTrigger className="h-8 max-w-[180px] sm:max-w-[240px] text-xs font-medium bg-background border-border/60 truncate">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {problemList.map((p, idx) => (
                <SelectItem key={p.id} value={p.id} className="text-xs">
                  {idx + 1}. {p.title} ({p.difficulty})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Quick Problem Bank Browser Modal Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setBrowseModalOpen(true)}
            className="h-8 px-2 text-xs border-primary/30 text-primary bg-primary/5 hover:bg-primary/10 shrink-0 flex items-center gap-1.5"
            title="Browse all questions with search & categories"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Browse</span>
            <Badge variant="secondary" className="text-[10px] px-1 py-0 h-4 bg-primary/20 text-primary">
              {PROBLEM_BANK.length}
            </Badge>
          </Button>

          {getDifficultyBadge(currentProblem.difficulty)}
          <Badge variant="outline" className="hidden md:inline-flex text-[10px] capitalize">
            {currentProblem.category}
          </Badge>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsFocusMode(!isFocusMode)}
            className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground hidden sm:flex items-center gap-1"
            title={isFocusMode ? "Exit Focus Mode (Esc)" : "Editor Focus Mode"}
          >
            {isFocusMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-primary" />
                <span>Exit Focus</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Focus Mode</span>
              </>
            )}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={()=>handleRun()}
            disabled={isRunning || isSubmitting}
            className="h-8 px-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
          >
            <Play className="w-3.5 h-3.5 mr-1 fill-current" />
            <span>{isRunning ? "Running..." : "Run"}</span>
          </Button>

          <Button
            variant="default"
            size="sm"
            onClick={handleSubmit}
            disabled={isRunning || isSubmitting}
            className="h-8 px-3.5 text-xs font-semibold"
          >
            <span>{isSubmitting ? "Submitting..." : "Submit"}</span>
          </Button>
        </div>
      </header>

      {/* Mobile Tab Switcher */}
      <div className="lg:hidden border-b border-border/50 bg-muted/20 px-2 shrink-0">
        <Tabs value={mobileActiveTab} onValueChange={setMobileActiveTab} className="w-full">
          <TabsList className="grid grid-cols-4 h-9 bg-transparent">
            <TabsTrigger value="problem" className="text-xs">Problem</TabsTrigger>
            <TabsTrigger value="code" className="text-xs">Code</TabsTrigger>
            <TabsTrigger value="tests" className="text-xs">Tests</TabsTrigger>
            <TabsTrigger value="coach" className="text-xs">AI Coach</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Main Workspace Layout */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left Column: Problem Statement & Structured Problem-Solving Notes */}
        <div
          className={`w-full lg:w-[36%] xl:w-[32%] flex flex-col bg-card border-r border-border/50 overflow-y-auto ${
            mobileActiveTab === "problem" && !isFocusMode ? "flex" : isFocusMode ? "hidden" : "hidden lg:flex"
          }`}
        >
          <div className="p-4 space-y-4 text-xs select-text">
            <div>
              <div className="flex items-center gap-2 text-muted-foreground text-[11px] mb-1">
                <span className="font-mono uppercase">{currentProblem.language}</span>
                <span>•</span>
                <span className="capitalize">{currentProblem.category} Category</span>
                <span>•</span>
                <span>Target: {currentProblem.timeComplexity || "O(n)"}</span>
              </div>
              <h2 className="text-lg font-bold text-foreground">
                {currentProblem.title}
              </h2>
            </div>

            {/* Problem Statement */}
            <div className="space-y-1.5">
              <h3 className="font-semibold text-foreground text-xs uppercase tracking-wider text-muted-foreground">
                Problem Description
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                {currentProblem.description}
              </p>
            </div>

            {!pack && <details className="rounded border p-3">
              <summary className="cursor-pointer font-medium">Debugging log · {currentProblem.category}</summary>
              <label className="block mt-3">Observed behavior
                <Textarea value={structuredNotes.actual||""} onChange={e=>handleNoteChange("actual",e.target.value)} placeholder="Trace the smallest failing input and record where it diverges."/>
              </label>
              <select aria-label="Failure type" className="bg-background border mt-2 p-2" value={structuredNotes.failure||""} onChange={e=>{
                handleNoteChange("failure",e.target.value);
                if(attempt.current)attempt.current.category=e.target.value||currentProblem.category;
              }}>
                <option value="">Classify the failure</option>
                {["Syntax","Boundary","Indexing","Loop","Null or reference","Logic","Data structure misuse","Complexity"].map(t=><option key={t}>{t}</option>)}
              </select>
            </details>}
            {/* Expected Behavior */}
            <div className="p-3 bg-muted/30 rounded-lg border border-border/40 space-y-1">
              <h4 className="font-semibold text-foreground text-[11px] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Expected Behavior</span>
              </h4>
              <p className="text-muted-foreground text-[11px] leading-relaxed">
                {currentProblem.expectedBehavior}
              </p>
            </div>

            {/* Constraints */}
            <div className="space-y-1.5">
              <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider text-muted-foreground">
                Constraints
              </h4>
              <ul className="space-y-1 list-disc list-inside font-mono text-[11px] text-muted-foreground">
                {currentProblem.constraints.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>

            {/* Public Test Cases Preview */}
            <div className="space-y-2">
              <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider text-muted-foreground">
                Sample Test Cases
              </h4>
              <div className="space-y-2">
                {currentProblem.publicTests.map((t, idx) => (
                  <div
                    key={t.id}
                    className="p-2.5 bg-background border border-border/40 rounded font-mono text-[11px] space-y-1"
                  >
                    <div className="text-muted-foreground text-[10px] font-sans">
                      Example {idx + 1}:
                    </div>
                    <div>
                      <span className="text-muted-foreground">Input: </span>
                      <span className="text-foreground">{t.input}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Expected: </span>
                      <span className="text-emerald-500 font-semibold">{t.expectedOutput}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Structured Problem-Solving Workflow (Collapsible) */}
            <Collapsible open={notesOpen} onOpenChange={setNotesOpen} className="border border-border/50 rounded-lg bg-background p-3 space-y-2">
              <CollapsibleTrigger className="flex items-center justify-between w-full text-xs font-semibold text-foreground hover:text-primary transition-colors">
                <span className="flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-primary" />
                  <span>Structured Problem-Solving Notes</span>
                </span>
                {notesOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-3 pt-2">
                <p className="text-[11px] text-muted-foreground">
                  Use this structured workflow to plan your algorithm before coding (auto-saved locally):
                </p>
                {["Understand","Input and output","Brute force","Optimized approach","Complexity","Implementation","Edge cases"].map((label,i)=>{
                  const key=["understand","io","baseline","approach","complexity","implementation","edges"][i];
                  return <label key={key} className="block text-xs">{i+1}. {label}
                    <Textarea value={structuredNotes[key]||""} onChange={e=>handleNoteChange(key,e.target.value)} className="mt-1 text-xs"/>
                  </label>
                })}
              </CollapsibleContent>
            </Collapsible>

            {/* Edge-Case Checklist (Collapsible) */}
            <Collapsible open={checklistOpen} onOpenChange={setChecklistOpen} className="border border-border/50 rounded-lg bg-background p-3 space-y-2">
              <CollapsibleTrigger className="flex items-center justify-between w-full text-xs font-semibold text-foreground hover:text-primary transition-colors">
                <span className="flex items-center gap-1.5">
                  <ListTodo className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Placement Edge-Case Checklist</span>
                </span>
                {checklistOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-2 pt-2">
                {EDGE_CASE_CHECKLIST_ITEMS.map((item) => (
                  <label
                    key={item.id}
                    className="flex items-center gap-2 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <Checkbox
                      checked={Boolean(checkedCases[item.id])}
                      onCheckedChange={() => handleToggleChecklist(item.id)}
                      className="h-3.5 w-3.5"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </CollapsibleContent>
            </Collapsible>

            {/* AI Prompt Coding & Engineering Guide (Collapsible) */}
            {currentProblem.aiPromptTemplate && (
              <Collapsible open={aiPromptOpen} onOpenChange={setAiPromptOpen} className="border border-primary/30 rounded-lg bg-primary/5 p-3 space-y-2">
                <CollapsibleTrigger className="flex items-center justify-between w-full text-xs font-semibold text-primary hover:opacity-80 transition-opacity">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                    <span>AI Prompt Coding & Engineering Guide</span>
                  </span>
                  {aiPromptOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-3 pt-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-[11px] text-muted-foreground">
                      Structured AI prompt template engineered for optimal LLM algorithmic accuracy:
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleCopyPrompt}
                        className="h-6 px-2 text-[10px] border-primary/30 hover:bg-primary/10"
                      >
                        {promptCopied ? <Check className="w-3 h-3 text-emerald-500 mr-1" /> : <Copy className="w-3 h-3 mr-1" />}
                        {promptCopied ? "Copied" : "Copy Prompt"}
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => review ? setGenerateModalOpen(true) : toast({title:"Submit an attempt before requesting generated code"})}
                        className="h-6 px-2 text-[10px] bg-primary text-primary-foreground hover:bg-primary/90"
                      >
                        <Sparkles className="w-3 h-3 mr-1" />
                        Generate with AI
                      </Button>
                    </div>
                  </div>

                  <pre className="p-2.5 bg-background border border-border/50 rounded font-mono text-[10.5px] text-foreground/90 whitespace-pre-wrap leading-relaxed overflow-x-auto max-h-48">
                    {currentProblem.aiPromptTemplate}
                  </pre>

                  {currentProblem.promptEngineeringTips && currentProblem.promptEngineeringTips.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-border/40">
                      <h5 className="text-[10px] uppercase font-semibold text-primary tracking-wider">
                        Prompt Engineering Tips:
                      </h5>
                      <ul className="list-disc list-inside space-y-0.5 text-[11px] text-muted-foreground">
                        {currentProblem.promptEngineeringTips.map((tip, idx) => (
                          <li key={idx}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CollapsibleContent>
              </Collapsible>
            )}

            {/* Progressive Hints */}
            {currentProblem.hints && currentProblem.hints.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <HelpCircle className="w-3.5 h-3.5 text-amber-500" />
                  <span>Progressive Hints</span>
                </h4>
                <div className="space-y-1.5">
                  {currentProblem.hints.map((hint, i) => (
                    <div key={i} className="p-2 bg-amber-500/5 border border-amber-500/20 rounded text-[11px] text-zinc-300">
                      <span className="font-semibold text-amber-500 mr-1.5">Hint {i + 1}:</span>
                      {hint}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tags */}
            <div className="pt-2 flex flex-wrap gap-1.5">
              {currentProblem.tags.map((tag) => (
                <Badge key={tag} variant="secondary" className="text-[10px] font-normal">
                  #{tag}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        {/* Center / Right Column: Monaco Code Editor & Test Results Panel */}
        <div
          className={`flex-1 flex flex-col min-w-0 bg-[#1e1e1e] overflow-hidden ${
            isFocusMode
              ? "absolute inset-0 z-30 flex"
              : mobileActiveTab === "code" || mobileActiveTab === "tests"
              ? "flex"
              : "hidden lg:flex"
          }`}
        >
          {/* Top Half: Code Editor */}
          <div
            className={`flex-1 min-h-[320px] ${
              isFocusMode
                ? "h-[65%]"
                : mobileActiveTab === "tests"
                ? "hidden lg:block lg:h-[60%]"
                : "h-full lg:h-[60%]"
            }`}
          >
            <CodeEditor
              code={code}
              onChange={value=>saveDraft(value)}
              language={language}
              onLanguageChange={lang=>saveDraft((pack&&localStorage.getItem(draftKey+":"+lang))??pack?.codingDetails?.starterCode?.[lang]??code,lang)}
              onRun={handleRun}
              onSubmit={handleSubmit}
              onReset={handleReset}
              onOpenAIGenerate={() => review ? setGenerateModalOpen(true) : toast({title:"Submit an attempt before requesting generated code"})}
              isRunning={isRunning}
              isSubmitting={isSubmitting}
              isFocusMode={isFocusMode}
              onToggleFocusMode={() => setIsFocusMode(!isFocusMode)}
              problemTitle={currentProblem.title}
              statusBadge={getDifficultyBadge(currentProblem.difficulty)}
            />
          </div>

          {/* Bottom Half: Test Results, Custom Tests, and Output */}
          <div
            className={`min-h-[220px] border-t border-border/40 ${
              isFocusMode
                ? "h-[35%]"
                : mobileActiveTab === "code"
                ? "hidden lg:block lg:h-[40%]"
                : "block h-[40%]"
            }`}
          >
            <TestResultsPanel
              result={executionResult}
              isRunning={isRunning || isSubmitting}
              key={currentProblem.id}
              customTests={customTests}
              onRunTest={test=>handleRun(test)}
              declared={structuredNotes.complexity}
              onAddCustomTest={handleAddCustomTest}
              onDeleteCustomTest={handleDeleteCustomTest}
              onClearCustomTests={handleClearCustomTests}
              expectedComplexity={{
                time: currentProblem.timeComplexity,
                space: currentProblem.spaceComplexity,
              }}
            />
          </div>
        </div>

        {/* Right Column: AI Coding Coach Panel */}
        <div
          className={`w-full lg:w-[28%] xl:w-[26%] flex flex-col bg-card border-l border-border/50 ${
            isFocusMode
              ? "hidden"
              : mobileActiveTab === "coach"
              ? "flex"
              : "hidden lg:flex"
          }`}
        >
          <AICoachPanel
            problem={currentProblem}
            code={code}
            language={language}
            mode="practice"
            compilerOutput={executionResult?.compileOutput}
            failedTest={executionResult?.testResults.find((t) => !t.passed)}
            onOpenGenerateModal={() => review ? setGenerateModalOpen(true) : toast({title:"Submit an attempt before requesting generated code"})}
          />
        </div>
      </div>

      {/* AI Code Generation Modal */}
      <GenerateCodeModal
        open={generateModalOpen}
        onOpenChange={setGenerateModalOpen}
        problem={currentProblem}
        currentLanguage={language}
        onInsertCode={handleInsertGeneratedCode}
      />

      {/* Browse Question Bank Modal */}
      <Dialog open={browseModalOpen} onOpenChange={setBrowseModalOpen}>
        <DialogContent className="max-w-3xl bg-card border-border/60 max-h-[85vh] flex flex-col p-5">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between text-base">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-primary" />
                <span>Coding Lab Question Bank</span>
                <Badge variant="secondary" className="text-xs">
                  {browseFilteredProblems.length} / {PROBLEM_BANK.length} Questions
                </Badge>
              </div>
            </DialogTitle>
          </DialogHeader>

          {/* Search & Category Filter Pills */}
          <div className="space-y-2.5 pt-2">
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={browseSearch}
                onChange={(e) => setBrowseSearch(e.target.value)}
                placeholder="Search by problem title, keyword, data structure, or tag..."
                className="pl-9 h-9 text-xs bg-background/80"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
              {[
                { id: "all", label: `All (${PROBLEM_BANK.length})` },
                { id: "leetcode-medium", label: "LeetCode Medium (56)" },
                { id: "ai-prompt", label: "AI Prompt Coding" },
                { id: "array", label: "Arrays & Two Pointers" },
                { id: "string", label: "Strings & Sliding Window" },
                { id: "linked-list", label: "Linked Lists" },
                { id: "search-sort", label: "Binary Search" },
                { id: "trees", label: "Trees & BST" },
                { id: "graphs", label: "Graphs (BFS/DFS)" },
                { id: "dynamic-programming", label: "Dynamic Programming" },
                { id: "stack-queue", label: "Monotonic Stack / Queue" },
                { id: "recursion", label: "Backtracking & Recursion" },
                { id: "boundary", label: "Boundary & Intervals" },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setBrowseCategory(cat.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all ${
                    browseCategory === cat.id
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-muted/40 text-muted-foreground hover:bg-muted/80 hover:text-foreground border border-border/40"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Problem Cards List */}
          <div className="flex-1 overflow-y-auto space-y-2 mt-2 pr-1 max-h-[50vh]">
            {browseFilteredProblems.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-xs">
                No problems matched your search or category filter.
              </div>
            ) : (
              browseFilteredProblems.map((prob) => {
                const isSelected = prob.id === currentProblem.id;
                return (
                  <div
                    key={prob.id}
                    onClick={() => {
                      const idx = problemList.findIndex((p) => p.id === prob.id);
                      if (idx !== -1) {
                        setCurrentProblemIndex(idx);
                      } else {
                        // If selected from outside filtered list
                        const globalIdx = PROBLEM_BANK.findIndex((p) => p.id === prob.id);
                        if (globalIdx !== -1) setCurrentProblemIndex(globalIdx);
                      }
                      setBrowseModalOpen(false);
                      toast({ title: "Switched Problem", description: prob.title });
                    }}
                    className={`p-3 rounded-lg border cursor-pointer transition-all ${
                      isSelected
                        ? "bg-primary/10 border-primary shadow-sm"
                        : "bg-background/60 hover:bg-muted/40 border-border/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-xs text-foreground">
                          {prob.title}
                        </span>
                        {getDifficultyBadge(prob.difficulty)}
                        <Badge variant="outline" className="text-[10px] uppercase font-mono">
                          {prob.language}
                        </Badge>
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {prob.category}
                        </Badge>
                        {prob.aiPromptTemplate && (
                          <Badge className="bg-primary/20 text-primary border-primary/30 text-[10px] flex items-center gap-1">
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>AI Prompt</span>
                          </Badge>
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground shrink-0 font-mono">
                        {prob.timeComplexity || "O(n)"}
                      </span>
                    </div>

                    <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                      {prob.description}
                    </p>

                    <div className="flex items-center gap-1 mt-2 flex-wrap">
                      {prob.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-muted/50 text-muted-foreground"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
