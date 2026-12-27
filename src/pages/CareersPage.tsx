import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, BrainCircuit, BriefcaseBusiness, Check, CircleCheck, Code2, Copy, Database, Globe2, GraduationCap, Layers3, Mail, Megaphone, MonitorSmartphone, Palette, Rocket, Search, ShieldCheck, Sparkles, Users, Workflow, type LucideIcon } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useFirebaseAuth } from '@/hooks/useFirebaseAuth';

const CONTACT = 'paramanikbinay7@gmail.com';
const WEBMITRAA_URL = 'https://webmitraa.preptrackos.online/';
type Team = 'PrepTrackOS' | 'WebMitraa' | 'Both teams';
type Filter = 'All teams' | 'PrepTrackOS' | 'WebMitraa';
type Role = { id: string; title: string; team: Team; icon: LucideIcon; description: string; skills: string[]; learning: string };

const roles: Role[] = [
  { id: 'frontend', title: 'Frontend Developer Intern', team: 'Both teams', icon: MonitorSmartphone, description: 'Build polished, accessible product experiences and responsive client websites.', skills: ['React', 'TypeScript', 'CSS'], learning: 'Component architecture, responsive interfaces, accessibility and design handoff.' },
  { id: 'backend', title: 'Backend Developer Intern', team: 'Both teams', icon: Database, description: 'Help create reliable APIs, data workflows and authentication integrations.', skills: ['APIs', 'SQL', 'Node.js / Python'], learning: 'API design, database modeling, security fundamentals and deployment.' },
  { id: 'fullstack', title: 'Full Stack Developer Intern', team: 'WebMitraa', icon: Layers3, description: 'Turn a client brief into a working, end-to-end web experience.', skills: ['React', 'Backend', 'Git'], learning: 'Client discovery, implementation, testing and website launches.' },
  { id: 'ai-ml', title: 'AI / ML Intern', team: 'PrepTrackOS', icon: BrainCircuit, description: 'Explore intelligent study features, useful evaluation methods and responsible AI.', skills: ['Python', 'ML basics', 'Evaluation'], learning: 'Experiment design, model evaluation, prompt workflows and documentation.' },
  { id: 'ui-ux', title: 'UI/UX Design Intern', team: 'Both teams', icon: Palette, description: 'Research user needs, translate ideas into prototypes and improve usability.', skills: ['Figma', 'Wireframes', 'Research'], learning: 'Product design, design systems, user feedback and prototyping.' },
  { id: 'qa', title: 'QA & Product Testing Intern', team: 'Both teams', icon: ShieldCheck, description: 'Find bugs, write test cases and help deliver dependable releases.', skills: ['Testing', 'Bug reports', 'Git'], learning: 'Test planning, reproducible defects, regression checks and quality workflows.' },
  { id: 'content', title: 'Technical Content Intern', team: 'PrepTrackOS', icon: BookOpen, description: 'Create educational explanations, coding exercises and placement learning resources.', skills: ['Writing', 'CS fundamentals', 'Research'], learning: 'Technical communication, curriculum design and content quality review.' },
  { id: 'growth', title: 'Community & Growth Intern', team: 'Both teams', icon: Megaphone, description: 'Help build a useful learner community and communicate what our products offer.', skills: ['Communication', 'Content', 'Community'], learning: 'Product storytelling, user research, campaigns and community operations.' },
  { id: 'cloud', title: 'Cloud & DevOps Intern', team: 'Both teams', icon: Workflow, description: 'Explore deployment workflows, monitoring, documentation and automation.', skills: ['Git', 'Cloud basics', 'CI/CD'], learning: 'Release pipelines, reliability and practical cloud operations.' },
];

const benefits = [
  { icon: Rocket, title: 'Real project experience', text: 'Contribute to practical product or web projects with clear scope and guidance.' },
  { icon: Users, title: 'Mentorship & feedback', text: 'Learn through reviews, constructive feedback and collaboration with the team.' },
  { icon: Code2, title: 'Build your portfolio', text: 'Practice Git, technical documentation and project storytelling; approved work can be showcased.' },
  { icon: GraduationCap, title: 'Learn by doing', text: 'Grow your fundamentals through hands-on work and the PrepTrackOS learning tools.' },
  { icon: Globe2, title: 'Cross-team exposure', text: 'Explore educational technology and client-focused web development in one ecosystem.' },
  { icon: Sparkles, title: 'Career development', text: 'Practice communication, problem solving and teamwork in a guided professional setting.' },
];

const stages = [
  ['Send your application', 'Choose a role and tell us what you know, what you want to learn and when you can contribute.'],
  ['Get to know each other', 'If shortlisted, discuss your interests, projects and expectations with the team.'],
  ['Practical conversation', 'We may discuss a small role-relevant exercise or your existing portfolio.'],
  ['Agree on the details', 'Selected candidates receive clear role, schedule, duration, compensation and certificate terms before joining.'],
];

type FormData = { name: string; email: string; education: string; role: string; availability: string; portfolio: string; motivation: string; consent: boolean };
const emptyForm: FormData = {name:'',email:'',education:'',role:'',availability:'',portfolio:'',motivation:'',consent:false};
const fieldClass = 'min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground/80 focus-visible:ring-2 focus-visible:ring-primary/60';
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50';
function Field({ label, optional, children }: { label: string; optional?: boolean; children: ReactNode }) {
  return <label className="block min-w-0 space-y-2"><span className="block text-sm font-semibold">{label}{optional && <span className="ml-1 font-normal text-muted-foreground">(optional)</span>}</span>{children}</label>;
}
function safeLine(text:string) {return text.trim().replace(/[\r\n]+/g, ' ');}
function makeApplication(form:FormData, role:Role) {
  const subject = 'Internship application — ' + role.title;
  const body = [
    'Hello PrepTrackOS & WebMitraa team,', '', 'I would like to be considered for this internship.',
    '', 'Role: '+role.title, 'Team: '+role.team, 'Name: '+safeLine(form.name), 'Email: '+safeLine(form.email),
    'Education / background: '+safeLine(form.education), 'Availability: '+safeLine(form.availability),
    'Portfolio / GitHub: '+(safeLine(form.portfolio)||'Not provided'), '', 'Why I want to join:', form.motivation.trim(),
    '', 'I understand that selection is not guaranteed and that the role terms will be discussed during selection.', '', 'Thank you,', safeLine(form.name),
  ].join('\n');
  return {subject,body,mailto:'mailto:'+CONTACT+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)};
}

export default function CareersPage() {
  const {user} = useFirebaseAuth();
  const [params] = useSearchParams();
  const initialTeam:Filter = params.get('team') === 'webmitraa' ? 'WebMitraa' : params.get('team') === 'preptrackos' ? 'PrepTrackOS' : 'All teams';
  const [team,setTeam] = useState<Filter>(initialTeam);
  const [search,setSearch] = useState('');
  const [form,setForm] = useState<FormData>(emptyForm);
  const [draft,setDraft] = useState<ReturnType<typeof makeApplication>|null>(null);
  const [error,setError] = useState('');
  const [copied,setCopied] = useState(false);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const roleRef = useRef<HTMLSelectElement>(null);
  const filtered = useMemo(() => roles.filter(r => (team === 'All teams' || r.team === team || r.team === 'Both teams') && [r.title,r.team,...r.skills,r.description].join(' ').toLowerCase().includes(search.trim().toLowerCase())),[team,search]);
  const update = <K extends keyof FormData>(key:K,value:FormData[K]) => {
    setForm(previous=>({...previous,[key]:value})); setDraft(null); setError(''); setCopied(false);
  };
  function choose(role:string) {update('role',role); document.getElementById('internship-application')?.scrollIntoView({block:'start'}); requestAnimationFrame(()=>roleRef.current?.focus({preventScroll:true}));}
  function prepare(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const role=roles.find(r=>r.id===form.role);
    if(!role||!form.name.trim()||!form.education.trim()||form.motivation.trim().length<20||!form.consent) {setError('Please check the required fields and explain your motivation in at least 20 characters.'); return;}
    if(form.portfolio.trim()) {
      try {const url=new URL(form.portfolio.trim()); if(!['https:','http:'].includes(url.protocol)) throw Error();} catch {setError('Please enter an http:// or https:// portfolio link, or leave it blank.');return;}
    }
    setDraft(makeApplication(form,role)); setCopied(false);
    requestAnimationFrame(()=>document.getElementById('application-preview')?.scrollIntoView({block:'nearest'}));
  }
  async function copyApplication() {
    if(!draft) return;
    try {await navigator.clipboard.writeText('To: '+CONTACT+'\nSubject: '+draft.subject+'\n\n'+draft.body);setCopied(true);}
    catch {setError('Clipboard access is unavailable. Select and copy the draft text below.');}
  }
  const Content = user ? 'div' : 'main';
  return <div className="min-h-screen bg-background text-foreground">
    {!user && <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-xl"><div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6"><Link to="/auth" aria-label="PrepTrackOS sign in"><Logo size="sm"/></Link><div className="flex items-center gap-3"><a href={WEBMITRAA_URL} className="hidden items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground sm:inline-flex">WebMitraa <ArrowUpRight size={15}/></a><Link to="/auth" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold hover:bg-accent">Sign in <ArrowRight size={15}/></Link></div></div></header>}
    <Content className="mx-auto max-w-7xl space-y-12 px-4 pb-24 pt-5 sm:px-6 md:pb-10 lg:px-8">
      <section className="relative isolate overflow-hidden rounded-[1.75rem] border border-violet-400/20 bg-[#0b1227] text-white shadow-xl">
        <div aria-hidden="true" className="absolute inset-0 -z-10" style={{background:'radial-gradient(ellipse at 90% 20%, rgba(106,67,244,.32), transparent 52%), radial-gradient(ellipse at 100% 100%, rgba(24,192,217,.20), transparent 45%)'}}/>
        <div className="grid gap-9 p-6 sm:p-10 lg:grid-cols-[1.25fr_.75fr] lg:items-center lg:p-12">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-200"><span className="h-2 w-2 rounded-full bg-emerald-400"/> Internship expressions of interest</div>
            <h1 className="max-w-3xl text-4xl font-bold leading-[1.08] tracking-[-.045em] sm:text-5xl lg:text-6xl">Learn with purpose.<br/><span className="bg-gradient-to-r from-violet-300 via-cyan-200 to-cyan-400 bg-clip-text text-transparent">Build with us.</span></h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">Join the next chapter of PrepTrackOS and WebMitraa. Bring curiosity, learn from real challenges, and help create tools and websites that make a difference.</p>
            <div className="mt-7 flex flex-wrap gap-3"><a href="#internship-roles" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-violet-400 px-5 py-3 font-semibold text-[#11142b] hover:bg-violet-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">Explore opportunities <ArrowDown size={18}/></a><a href="#internship-application" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold hover:bg-white/10">Apply for an internship <ArrowRight size={18}/></a></div>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-300"><span className="inline-flex items-center gap-2"><Check className="text-cyan-300" size={15}/> Students & early-career learners</span><span className="inline-flex items-center gap-2"><Check className="text-cyan-300" size={15}/> No application fee</span></div>
          </div>
          <div className="grid gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/[.06] p-5"><div className="mb-4 flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-xl bg-violet-400/10"><Logo iconOnly size="md"/></div><div><h2 className="text-lg font-bold">PrepTrackOS</h2><p className="text-xs text-slate-300">Education & placement technology</p></div></div><p className="text-sm leading-relaxed text-slate-300">Help learners practice, prepare and grow with purposeful software.</p><button type="button" onClick={()=>{setTeam('PrepTrackOS');document.getElementById('internship-roles')?.scrollIntoView()}} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-violet-200 hover:text-white">Explore PrepTrackOS roles <ArrowRight size={16}/></button></div>
            <div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/[.055] p-5"><div className="mb-4 flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-xl bg-cyan-400/15 text-cyan-200"><Globe2 size={26}/></div><div><h2 className="text-lg font-bold">WebMitraa</h2><p className="text-xs text-slate-300">Website design & digital solutions</p></div></div><p className="text-sm leading-relaxed text-slate-300">Work on practical website experiences for businesses and organizations.</p><div className="mt-4 flex flex-wrap gap-x-4 gap-y-2"><button type="button" onClick={()=>{setTeam('WebMitraa');document.getElementById('internship-roles')?.scrollIntoView()}} className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-200 hover:text-white">Explore roles <ArrowRight size={16}/></button><a href={WEBMITRAA_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-200 hover:text-white">Visit website <ArrowUpRight size={15}/></a></div></div>
          </div>
        </div>
      </section>

      <section aria-labelledby="benefits-title" className="space-y-5">
        <div><h2 id="benefits-title" className="text-2xl font-bold tracking-tight sm:text-3xl">What you can gain</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Meaningful learning, collaboration and practical experience — shaped around your role and availability.</p></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{benefits.map(({icon:Icon,title,text})=><article key={title} className="rounded-2xl border border-border bg-card p-5"><div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><Icon size={21}/></div><h3 className="font-semibold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p></article>)}</div>
      </section>

      <section id="internship-roles" className="scroll-mt-24 space-y-5" aria-labelledby="roles-title">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h2 id="roles-title" className="text-2xl font-bold tracking-tight sm:text-3xl">Find your internship track</h2><p className="mt-2 text-sm text-muted-foreground">Tell us which area you want to grow in. Prior professional experience is not required to express interest.</p></div><span className="shrink-0 text-sm text-muted-foreground">{roles.length} role tracks</span></div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center"><div className="flex flex-wrap gap-2" aria-label="Filter by team">{(['All teams','PrepTrackOS','WebMitraa'] as Filter[]).map(option=><button key={option} type="button" aria-pressed={team===option} onClick={()=>setTeam(option)} className={'rounded-xl border px-4 py-2.5 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-primary '+(team===option?'border-primary/50 bg-primary/10 text-primary':'border-border bg-card hover:bg-muted')}>{option}</button>)}</div><div className="relative min-w-0 flex-1 sm:ml-auto sm:max-w-xs"><Search size={17} className="pointer-events-none absolute left-3.5 top-3.5 text-muted-foreground"/><input aria-label="Search internships" className={fieldClass+' pl-10'} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search skills or roles"/></div></div>
        <p className="text-xs text-muted-foreground" aria-live="polite">{filtered.length} matching {filtered.length===1?'track':'tracks'}</p>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{filtered.map(({icon:Icon,...role})=><article key={role.id} className="group flex min-w-0 flex-col rounded-2xl border border-border bg-card p-5 transition hover:border-primary/50"><div className="flex items-start justify-between gap-2"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon size={23}/></div><span className={'rounded-full border px-2.5 py-1 text-xs font-semibold '+(role.team==='WebMitraa'?'border-cyan-500/25 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300':'border-primary/25 bg-primary/10 text-primary')}>{role.team}</span></div><h3 className="mt-4 text-lg font-bold">{role.title}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{role.description}</p><div className="mt-4 flex flex-wrap gap-1.5">{role.skills.map(skill=><span className="rounded-md border border-border bg-muted/60 px-2 py-1 text-xs text-muted-foreground" key={skill}>{skill}</span>)}</div><p className="mt-4 flex-1 text-xs leading-relaxed text-muted-foreground"><span className="font-semibold text-foreground">Learn:</span> {role.learning}</p><button type="button" onClick={()=>choose(role.id)} className="mt-5 flex min-h-11 items-center justify-between rounded-xl border border-border px-4 text-sm font-semibold hover:bg-primary/10 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary">Apply for this role <ArrowRight size={16}/></button></article>)}</div>
        {!filtered.length&&<div className="rounded-2xl border border-dashed border-border p-8 text-center"><p className="font-semibold">No matching internships</p><button type="button" onClick={()=>{setSearch('');setTeam('All teams')}} className="mt-3 text-sm font-semibold text-primary underline">Reset filters</button></div>}
      </section>

      <section aria-labelledby="process-title" className="rounded-2xl border border-border bg-card p-5 sm:p-8">
        <h2 id="process-title" className="text-2xl font-bold tracking-tight">How joining works</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{stages.map(([title,description],i)=><div key={title} className="relative flex gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">{i+1}</span><div><h3 className="text-sm font-bold">{title}</h3><p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{description}</p></div></div>)}</div>
        <div className="mt-6 flex gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm leading-relaxed"><ShieldCheck size={21} className="mt-0.5 shrink-0 text-primary"/><p><strong>Transparent terms.</strong> Role availability, schedule, duration, compensation and certificate eligibility are discussed during selection. There is no application fee and no guaranteed offer or job conversion.</p></div>
      </section>

      <section id="internship-application" className="scroll-mt-24 grid items-start gap-5 lg:grid-cols-[.7fr_1.3fr]" aria-labelledby="application-title">
        <div className="rounded-2xl border border-border bg-card p-6"><div className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary"><BriefcaseBusiness size={25}/></div><h2 ref={formHeading} id="application-title" className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">Start your journey</h2><p className="mt-3 text-sm leading-relaxed text-muted-foreground">We welcome students, fresh graduates and self-taught learners. Tell us where you are today and what you hope to build.</p><div className="mt-5 space-y-3 text-sm text-muted-foreground"><p className="flex items-start gap-2"><CircleCheck size={17} className="mt-0.5 shrink-0 text-primary"/> Submit one application for your preferred role.</p><p className="flex items-start gap-2"><CircleCheck size={17} className="mt-0.5 shrink-0 text-primary"/> Share a portfolio or GitHub link if you have one.</p><p className="flex items-start gap-2"><CircleCheck size={17} className="mt-0.5 shrink-0 text-primary"/> No password, identity document or payment is requested.</p></div><div className="mt-6 border-t border-border pt-4"><p className="text-xs font-medium text-muted-foreground">Application inbox</p><a href={'mailto:'+CONTACT} className="mt-1 flex items-center gap-2 break-all text-sm font-semibold text-primary hover:underline"><Mail size={16} className="shrink-0"/>{CONTACT}</a></div></div>
        <div className="min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-8"><h3 className="text-xl font-bold">Internship application</h3><p className="mt-2 text-sm text-muted-foreground">Prepare a private email draft. Review it before sending to the team.</p>
          <form onSubmit={prepare} className="mt-6 space-y-5">
            <Field label="Preferred role"><select ref={roleRef} required className={fieldClass} value={form.role} onChange={e=>update('role',e.target.value)}><option value="">Select a role</option>{roles.map(r=><option key={r.id} value={r.id}>{r.title} — {r.team}</option>)}</select></Field>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Full name"><input required maxLength={100} autoComplete="name" className={fieldClass} placeholder="Your full name" value={form.name} onChange={e=>update('name',e.target.value)}/></Field><Field label="Email"><input required maxLength={160} type="email" autoComplete="email" className={fieldClass} placeholder="you@example.com" value={form.email} onChange={e=>update('email',e.target.value)}/></Field></div>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Education / background"><input required maxLength={150} className={fieldClass} placeholder="Course, year or current experience" value={form.education} onChange={e=>update('education',e.target.value)}/></Field><Field label="Weekly availability"><select required className={fieldClass} value={form.availability} onChange={e=>update('availability',e.target.value)}><option value="">Select availability</option><option>5–10 hours</option><option>10–20 hours</option><option>20+ hours</option><option>Discuss with team</option></select></Field></div>
            <Field label="GitHub / portfolio link" optional><input type="url" maxLength={220} className={fieldClass} placeholder="https://github.com/your-name" value={form.portfolio} onChange={e=>update('portfolio',e.target.value)}/></Field>
            <Field label="Why do you want to join?"><textarea required minLength={20} maxLength={600} rows={5} className={fieldClass+' resize-y'} placeholder="What have you learned, what interests you, and what do you want to build?" value={form.motivation} onChange={e=>update('motivation',e.target.value)}/><span className="block text-right text-xs text-muted-foreground">{form.motivation.length}/600</span></Field>
            <label className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground"><input type="checkbox" required checked={form.consent} onChange={e=>update('consent',e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-primary"/><span>I agree to share my application with the PrepTrackOS and WebMitraa team for internship consideration and contact. The application is not a guaranteed offer.</span></label>
            {error&&<p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
            <button type="submit" className={primary+' w-full'}>Prepare application <ArrowRight size={17}/></button>
          </form>
          {draft&&<div id="application-preview" className="mt-6 scroll-mt-24 rounded-xl border border-primary/25 bg-primary/5 p-4"><div className="flex items-center gap-2 text-primary"><CircleCheck size={19}/><h4 className="font-bold">Draft ready — not sent yet</h4></div><p className="mt-2 text-sm text-muted-foreground">Review below, then open your email app and press Send there. You may attach your résumé in the email if you wish. If your email app doesn't open, copy the draft and send it manually.</p><div className="mt-4 space-y-1 text-sm"><p><strong>To:</strong> {CONTACT}</p><p><strong>Subject:</strong> {draft.subject}</p></div><pre tabIndex={0} className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-background p-3 font-sans text-sm leading-relaxed">{draft.body}</pre><div className="mt-4 flex flex-wrap gap-2"><a className={primary} href={draft.mailto}><Mail size={17}/> Open email app</a><button type="button" onClick={()=>void copyApplication()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold hover:bg-muted">{copied?<Check size={16}/>:<Copy size={16}/>} {copied?'Copied':'Copy application'}</button></div><p className="mt-3 text-xs text-muted-foreground" aria-live="polite">{copied?'Draft copied. Paste it into your email.':'Nothing is sent or saved by this form until you send the email yourself.'}</p></div>}
        </div>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground"><span>PrepTrackOS × WebMitraa · Careers</span><div className="flex items-center gap-4"><Link className="inline-flex items-center gap-1 hover:text-foreground" to={user?'/':'/auth'}><ArrowLeft size={14}/> {user?'Back to workspace':'PrepTrackOS sign in'}</Link><a href={WEBMITRAA_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-foreground">WebMitraa <ArrowUpRight size={14}/></a></div></footer>
    </Content>
  </div>;
}
