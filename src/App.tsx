import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import {
  ArrowRight, ArrowUpRight, Activity, Brain, Check, ChevronDown, Dumbbell,
  LogOut, Menu, Plus, ShieldCheck, Sparkles, Target, X, Zap, Pencil, Trash2, CheckCheck, Settings, UserRound, Award, Trophy, Gift, Flag
} from "lucide-react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Habit = {
  id: string;
  title: string;
  category: "appearance" | "body" | "mindset";
  created_at: string;
};
type Progress = { xp: number; level: number };
type Log = { habit_id: string; completed_on: string };

const areas = [
  { icon: Sparkles, key: "appearance", name: "APPEARANCE", title: "Cuide dos detalhes.", copy: "Rotinas práticas de autocuidado, pele, cabelo e estilo." },
  { icon: Dumbbell, key: "body", name: "BODY", title: "Evolua no seu ritmo.", copy: "Movimento, força e hábitos que respeitam sua realidade." },
  { icon: Brain, key: "mindset", name: "MINDSET", title: "Mente alinhada.", copy: "Objetivos claros, foco e pequenas ações consistentes." },
] as const;
const suggestions = [
  { title: "Beber água ao acordar", category: "body" as const },
  { title: "Fazer 15 minutos de movimento", category: "body" as const },
  { title: "Seguir rotina de skincare", category: "appearance" as const },
  { title: "Ler por 10 minutos", category: "mindset" as const },
];
const categoryLabel = { appearance: "APPEARANCE", body: "BODY", mindset: "MINDSET" };
const localDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const today = () => localDateKey(new Date());
const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return localDateKey(date);
};

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [canResendConfirmation, setCanResendConfirmation] = useState(false);
  const [busy, setBusy] = useState(false);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [progress, setProgress] = useState<Progress>({ xp: 0, level: 1 });
  const [habitTitle, setHabitTitle] = useState("");
  const [habitCategory, setHabitCategory] = useState<Habit["category"]>("mindset");
  const [showAdd, setShowAdd] = useState(false);
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editingHabitTitle, setEditingHabitTitle] = useState("");
  const [dataMessage, setDataMessage] = useState("");
  const [faq, setFaq] = useState<number | null>(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [settingsMessage, setSettingsMessage] = useState("");

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!supabase || !user) return;
    setDataMessage("");
    const [habitResult, logResult, progressResult, profileResult] = await Promise.all([
      supabase.from("habits").select("id,title,category,created_at").eq("user_id", user.id).eq("is_active", true).order("created_at", { ascending: true }),
      supabase.from("habit_logs").select("habit_id,completed_on").eq("user_id", user.id).gte("completed_on", daysAgo(89)),
      supabase.from("user_progress").select("xp,level").eq("user_id", user.id).maybeSingle(),
      supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
    ]);
    const error = habitResult.error || logResult.error || progressResult.error;
    if (error) {
      setDataMessage("Não foi possível carregar seus dados. Confira se as migrações do VEKI foram executadas no Supabase.");
      return;
    }
    setHabits((habitResult.data ?? []) as Habit[]);
    setLogs((logResult.data ?? []) as Log[]);
    if (progressResult.data) setProgress(progressResult.data as Progress);
    if (profileResult.data?.display_name) setProfileName(profileResult.data.display_name);
  }, [user]);

  useEffect(() => { if (user) void loadDashboard(); }, [user, loadDashboard]);

  const todayKey = today();
  const todaysLogs = useMemo(() => logs.filter((log) => log.completed_on === todayKey), [logs, todayKey]);
  const completedIds = useMemo(() => new Set(todaysLogs.map((log) => log.habit_id)), [todaysLogs]);
  const completedCount = habits.filter((habit) => completedIds.has(habit.id)).length;
  const weeklyActivity = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      const key = localDateKey(date);
      return { key, label: date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", ""), count: new Set(logs.filter((log) => log.completed_on === key).map((log) => log.habit_id)).size };
    });
    return days;
  }, [logs]);
  const activeDays = useMemo(() => new Set(logs.map((log) => log.completed_on)), [logs]);
  const streak = useMemo(() => {
    const cursor = new Date();
    if (!activeDays.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    let count = 0;
    while (activeDays.has(localDateKey(cursor)) && count < 30) {
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }, [activeDays]);
  const weekCompletionCount = weeklyActivity.reduce((total, day) => total + day.count, 0);
  const weeklyGoal = 12;
  const weeklyGoalPercent = Math.min(100, Math.round((weekCompletionCount / weeklyGoal) * 100));
  const totalCompletions = logs.length;
  const achievements = [
    { id: "first", title: "Primeiro passo", description: "Conclua sua primeira missão.", unlocked: totalCompletions >= 1, icon: Flag },
    { id: "week", title: "Uma semana ativa", description: "Registre atividade em 7 dias diferentes.", unlocked: activeDays.size >= 7, icon: Award },
    { id: "thirty", title: "30 missões", description: "Conclua 30 missões no total.", unlocked: totalCompletions >= 30, icon: Trophy },
    { id: "xp", title: "Mil de experiência", description: "Alcance 1.000 XP acumulados.", unlocked: progress.xp >= 1000, icon: Zap },
  ];
  const rewards = [
    { xp: 100, title: "Começo consistente", description: "Primeiro marco da sua jornada." },
    { xp: 300, title: "Ritmo em construção", description: "Você está criando constância." },
    { xp: 600, title: "Nova fase", description: "Mais um marco de evolução pessoal." },
  ];
  const currentMonthKey = todayKey.slice(0, 7);
  const monthlyLogs = useMemo(() => logs.filter((log) => log.completed_on.startsWith(currentMonthKey)), [logs, currentMonthKey]);
  const monthlyActiveDays = useMemo(() => new Set(monthlyLogs.map((log) => log.completed_on)), [monthlyLogs]);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const calendarStart = new Date(monthStart);
  calendarStart.setDate(calendarStart.getDate() - ((calendarStart.getDay() + 6) % 7));
  const calendarDays = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(calendarStart);
    date.setDate(calendarStart.getDate() + index);
    const key = localDateKey(date);
    return { key, day: date.getDate(), inMonth: date.getMonth() === monthStart.getMonth(), count: logs.filter((log) => log.completed_on === key).length, isToday: key === todayKey };
  });
  const monthlyCompletionCount = monthlyLogs.length;
  const monthlyConsistency = Math.round((monthlyActiveDays.size / Math.max(1, new Date().getDate())) * 100);
  const xpToNext = progress.xp % 300;
  const percent = Math.round((xpToNext / 300) * 100);

  const handleAuth = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setAuthMessage(""); setCanResendConfirmation(false);
    try {
      if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: displayName.trim() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        if (!data.session) {
          setCanResendConfirmation(true);
          setAuthMessage("Cadastro iniciado. Enviamos um link de confirmação para seu e-mail. Confira também Spam e Promoções.");
        } else { setAuthOpen(false); setAuthMessage(""); }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        setAuthOpen(false);
      }
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "Não foi possível concluir. Tente novamente.");
    } finally { setBusy(false); }
  };

  const resendConfirmationEmail = async () => {
    if (!supabase || !email.trim()) return;
    setBusy(true); setAuthMessage("");
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) throw error;
      setAuthMessage("Solicitação de reenvio concluída. Confira sua caixa de entrada, Spam e Promoções.");
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "Não foi possível reenviar. Aguarde um pouco e tente novamente.");
    } finally { setBusy(false); }
  };

  const addHabit = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !user || !habitTitle.trim()) return;
    setBusy(true); setDataMessage("");
    const { error } = await supabase.from("habits").insert({
      user_id: user.id, title: habitTitle.trim(), category: habitCategory
    });
    if (error) setDataMessage("Não foi possível salvar o hábito. Tente novamente.");
    else { setHabitTitle(""); setShowAdd(false); await loadDashboard(); }
    setBusy(false);
  };

  const startEditingHabit = (habit: Habit) => {
    setEditingHabitId(habit.id);
    setEditingHabitTitle(habit.title);
    setDataMessage("");
  };

  const saveHabit = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !user || !editingHabitId || !editingHabitTitle.trim()) return;
    setBusy(true);
    const { error } = await supabase.from("habits").update({ title: editingHabitTitle.trim() }).eq("id", editingHabitId).eq("user_id", user.id);
    if (error) setDataMessage("Não foi possível atualizar o hábito. Tente novamente.");
    else { setEditingHabitId(null); setEditingHabitTitle(""); await loadDashboard(); }
    setBusy(false);
  };

  const deleteHabit = async (habitId: string) => {
    if (!supabase || !user || !window.confirm("Excluir este hábito e seu histórico de conclusão?")) return;
    setBusy(true);
    const { error } = await supabase.from("habits").delete().eq("id", habitId).eq("user_id", user.id);
    if (error) setDataMessage("Não foi possível excluir o hábito. Tente novamente.");
    else await loadDashboard();
    setBusy(false);
  };

  const completeHabit = async (habitId: string) => {
    if (!supabase) return;
    setBusy(true); setDataMessage("");
    const { error } = await supabase.rpc("complete_veki_habit", { p_habit_id: habitId, p_completed_on: today() });
    if (error) setDataMessage("Não foi possível registrar a missão. Verifique se a migração 0002 foi aplicada.");
    else await loadDashboard();
    setBusy(false);
  };

  const saveProfileSettings = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !user) return;
    setBusy(true);
    setSettingsMessage("");
    try {
      const cleanName = profileName.trim();
      if (!cleanName) throw new Error("Informe seu nome para continuar.");
      const { error: profileError } = await supabase.from("profiles").update({ display_name: cleanName, updated_at: new Date().toISOString() }).eq("id", user.id);
      if (profileError) throw profileError;
      const { error: metadataError } = await supabase.auth.updateUser({ data: { display_name: cleanName } });
      if (metadataError) throw metadataError;
      if (newPassword.trim()) {
        if (newPassword.length < 8) throw new Error("A nova senha precisa ter pelo menos 8 caracteres.");
        const { error: passwordError } = await supabase.auth.updateUser({ password: newPassword });
        if (passwordError) throw passwordError;
      }
      setNewPassword("");
      setSettingsMessage("Configurações atualizadas com sucesso.");
    } catch (error) {
      setSettingsMessage(error instanceof Error ? error.message : "Não foi possível salvar as configurações.");
    } finally { setBusy(false); }
  };

  const logout = async () => { if (supabase) await supabase.auth.signOut(); setHabits([]); setLogs([]); setProgress({ xp: 0, level: 1 }); };
  const openAuth = (mode: "signup" | "login" = "signup") => { setAuthMode(mode); setAuthMessage(""); setAuthOpen(true); };
  const scrollTo = (id: string) => { document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }); setMenuOpen(false); };

  if (!authReady) return <div className="loading-screen"><span className="logo-v">V</span><p>PREPARANDO SUA PRÓXIMA ERA...</p></div>;

  if (user) return (
    <div className="app-shell">
      <header className="app-topbar wrap">
        <a className="logo" href="#painel"><span className="logo-v">V</span>VEKI<span className="green">.</span></a>
        <div className="user-actions"><span>{profileName || user.user_metadata?.display_name || user.email}</span><button className="icon-button" onClick={() => { setSettingsMessage(""); setSettingsOpen(true); }} aria-label="Configurações da conta"><Settings size={17}/></button><button className="icon-button" onClick={logout} aria-label="Sair"><LogOut size={17}/></button></div>
      </header>
      <main className="wrap dashboard-page" id="painel">
        <div className="dashboard-welcome"><div><div className="kicker">YOUR PERSONAL SPACE / TODAY</div><h1>Olá{profileName || user.user_metadata?.display_name ? `, ${profileName || user.user_metadata.display_name}` : ""}.<br/><em>Vamos evoluir?</em></h1><p>Uma ação de cada vez. Seu progresso começa aqui.</p></div><div className="date-chip">{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</div></div>
        <div className="stats-grid">
          <article className="stat-card"><span><Zap size={16}/> TOTAL XP</span><strong>{progress.xp}</strong><small>Experiência acumulada</small></article>
          <article className="stat-card"><span><Target size={16}/> LEVEL</span><strong>{String(progress.level).padStart(2, "0")}</strong><small>Sua jornada em evolução</small></article>
          <article className="stat-card"><span><Check size={16}/> TODAY</span><strong>{completedCount}/{habits.length}</strong><small>Hábitos concluídos hoje</small></article>
        </div>
        <section className="xp-panel"><div className="xp-heading"><div><small>PRÓXIMO NÍVEL</small><strong>{xpToNext} <span>/ 300 XP</span></strong></div><b>{percent}%</b></div><div className="xp-track"><i style={{ width: percent + "%" }}/></div></section>
        <section className="activity-panel">
          <div className="activity-heading"><div><div className="kicker">CONSISTENCY / LAST 7 DAYS</div><h2>Sua constância<span>.</span></h2></div><div className="streak-chip"><Zap size={17}/><strong>{streak}</strong><small> {streak === 1 ? "DIA" : "DIAS"} DE SEQUÊNCIA</small></div></div>
          <div className="week-bars">{weeklyActivity.map((day) => <div className="week-day" key={day.key}><div className="week-bar-track"><i style={{ height: Math.max(day.count ? 14 : 4, Math.min(100, day.count * 22)) + "%" }}/></div><strong>{day.count}</strong><small>{day.label}</small></div>)}</div>
          <p className="activity-caption">Cada missão concluída conta. Continue no seu ritmo — consistência vale mais que intensidade.</p>
        </section>
        <section className="goals-panel">
          <div className="activity-heading"><div><div className="kicker">WEEKLY CHALLENGE / 007</div><h2>Meta da semana<span>.</span></h2></div><div className="goal-count">{weekCompletionCount}<small> / {weeklyGoal} MISSÕES</small></div></div>
          <div className="goal-track"><i style={{ width: weeklyGoalPercent + "%" }}/></div>
          <div className="goal-footer"><span>{weeklyGoalPercent}% concluído</span><span>{Math.max(0, weeklyGoal - weekCompletionCount)} para alcançar a meta</span></div>
          <p className="activity-caption">Complete 12 missões ao longo dos últimos 7 dias. Cada hábito concluído aproxima você do objetivo.</p>
        </section>
        <section className="achievements-panel">
          <div className="activity-heading"><div><div className="kicker">MILESTONES / 008</div><h2>Conquistas<span>.</span></h2></div><span className="achievement-total">{achievements.filter((item) => item.unlocked).length} / {achievements.length} DESBLOQUEADAS</span></div>
          <div className="achievement-grid">{achievements.map((item) => <article className={item.unlocked ? "achievement-card unlocked" : "achievement-card"} key={item.id}><div className="achievement-icon"><item.icon size={20}/></div><div><strong>{item.title}</strong><p>{item.description}</p></div><span>{item.unlocked ? "CONQUISTADA" : "BLOQUEADA"}</span></article>)}</div>
        </section>
        <section className="rewards-panel">
          <div className="activity-heading"><div><div className="kicker">XP MILESTONES / 009</div><h2>Marcos de recompensa<span>.</span></h2></div><Gift size={20}/></div>
          <div className="reward-grid">{rewards.map((item) => <article className={progress.xp >= item.xp ? "reward-card earned" : "reward-card"} key={item.xp}><div><small>{item.xp} XP</small><strong>{item.title}</strong><p>{item.description}</p></div><span>{progress.xp >= item.xp ? "ALCANÇADO" : "EM PROGRESSO"}</span></article>)}</div>
          <p className="activity-caption">Marcos simbólicos para celebrar seu progresso. Eles não representam benefícios pagos ou prêmios externos.</p>
        </section>
        <section className="history-panel">
          <div className="activity-heading"><div><div className="kicker">YOUR JOURNEY / THIS MONTH</div><h2>Seu histórico<span>.</span></h2></div><div className="history-month">{new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</div></div>
          <div className="month-stats">
            <article><strong>{monthlyCompletionCount}</strong><small>MISSÕES CONCLUÍDAS</small></article>
            <article><strong>{monthlyActiveDays.size}</strong><small>DIAS ATIVOS</small></article>
            <article><strong>{monthlyConsistency}%</strong><small>CONSISTÊNCIA NO MÊS</small></article>
          </div>
          <div className="calendar-grid" aria-label="Calendário de atividades do mês">
            {["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"].map((day) => <span className="calendar-weekday" key={day}>{day}</span>)}
            {calendarDays.map((day) => <div key={day.key} className={["calendar-day", day.inMonth ? "" : "outside", day.count ? "has-activity" : "", day.isToday ? "is-today" : ""].filter(Boolean).join(" ")} title={day.count ? day.count + (day.count === 1 ? " missão concluída" : " missões concluídas") : "Sem atividade"}><span>{day.day}</span>{day.count > 0 && <i>{day.count}</i>}</div>)}
          </div>
          <p className="activity-caption">O calendário mostra os dias em que você registrou pelo menos uma missão. Seu histórico é atualizado conforme você conclui hábitos.</p>
        </section>
        <section className="habits-section">
          <div className="section-row"><div><div className="kicker">BUILD YOUR ROUTINE</div><h2>Missões de hoje<span>.</span></h2></div><button className="btn-primary compact" onClick={() => setShowAdd(!showAdd)}><Plus size={16}/> NOVO HÁBITO</button></div>
          {showAdd && <form className="add-habit-form" onSubmit={addHabit}><input value={habitTitle} onChange={(e) => setHabitTitle(e.target.value)} placeholder="Ex.: Caminhar por 20 minutos" maxLength={100} required/><select value={habitCategory} onChange={(e) => setHabitCategory(e.target.value as Habit["category"])}><option value="appearance">Appearance</option><option value="body">Body</option><option value="mindset">Mindset</option></select><button className="btn-primary compact" disabled={busy}>SALVAR</button></form>}
          {dataMessage && <p className="inline-alert">{dataMessage}</p>}
          {habits.length === 0 ? <div className="empty-state"><Sparkles size={26}/><h3>Seu espaço começa com uma escolha.</h3><p>Adicione seu primeiro hábito ou escolha uma sugestão abaixo.</p><div className="suggestions">{suggestions.map((s) => <button key={s.title} onClick={async () => { if (!supabase) return; setBusy(true); const { error } = await supabase.from("habits").insert({ user_id: user.id, title: s.title, category: s.category }); if (error) setDataMessage("Não foi possível adicionar a sugestão."); else await loadDashboard(); setBusy(false); }} disabled={busy}>+ {s.title}</button>)}</div></div> : <div className="habit-list">{habits.map((habit) => { const done = completedIds.has(habit.id); return <article className={done ? "habit-row is-done" : "habit-row"} key={habit.id}><button className="habit-check" onClick={() => !done && completeHabit(habit.id)} disabled={done || busy} aria-label={done ? "Concluído" : "Concluir hábito"}>{done ? <Check size={17}/> : null}</button>{editingHabitId === habit.id ? <form className="edit-habit-form" onSubmit={saveHabit}><input aria-label="Nome do hábito" value={editingHabitTitle} onChange={(e) => setEditingHabitTitle(e.target.value)} maxLength={100} autoFocus required/><button className="habit-action save" disabled={busy} aria-label="Salvar alteração"><CheckCheck size={15}/></button><button type="button" className="habit-action" onClick={() => setEditingHabitId(null)} aria-label="Cancelar edição"><X size={15}/></button></form> : <><div className="habit-info"><strong>{habit.title}</strong><small>{categoryLabel[habit.category]}</small></div><span className="habit-xp">+{habit.category === "body" ? 30 : 20} XP</span>{done && <span className="done-label">CONCLUÍDO</span>}<div className="habit-actions"><button className="habit-action" onClick={() => startEditingHabit(habit)} disabled={busy} aria-label="Editar hábito"><Pencil size={14}/></button><button className="habit-action delete" onClick={() => deleteHabit(habit.id)} disabled={busy} aria-label="Excluir hábito"><Trash2 size={14}/></button></div></>}</article>; })}</div>}
        </section>
        <section className="dashboard-note"><ShieldCheck size={18}/><p>Seu progresso é privado e protegido por políticas de segurança no banco de dados. O XP é calculado pelo servidor para evitar alterações indevidas.</p></section>
        {settingsOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSettingsOpen(false); }}><section className="auth-modal settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title"><button className="modal-close" onClick={() => setSettingsOpen(false)} aria-label="Fechar"><X/></button><div className="kicker">YOUR ACCOUNT / SETTINGS</div><div className="profile-mark"><UserRound size={22}/></div><h2 id="settings-title">Sua conta.</h2><p>Atualize suas informações e mantenha sua jornada protegida.</p><form onSubmit={saveProfileSettings}><label>Nome de exibição<input value={profileName} onChange={(e) => setProfileName(e.target.value)} maxLength={60} placeholder="Seu nome" required/></label><label>E-mail da conta<input type="email" value={user.email || ""} readOnly disabled/></label><label>Nova senha <span className="field-hint">Deixe em branco para manter a senha atual.</span><input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} placeholder="Pelo menos 8 caracteres"/></label>{settingsMessage && <p className="auth-message">{settingsMessage}</p>}<button className="btn-primary auth-submit" disabled={busy}>{busy ? "SALVANDO..." : "SALVAR CONFIGURAÇÕES"} <CheckCheck size={16}/></button></form><small className="auth-privacy"><ShieldCheck size={13}/> O e-mail é exibido para conferência e não é alterado aqui.</small></section></div>}
      </main>
    </div>
  );

  return (
    <div className="app" id="inicio">
      <header className="header wrap"><a className="logo" href="#inicio"><span className="logo-v">V</span>VEKI<span className="green">.</span></a>
        <nav className={menuOpen ? "nav nav-open" : "nav"}><button onClick={() => scrollTo("manifesto")}>Manifesto</button><button onClick={() => scrollTo("plataforma")}>Plataforma</button><button onClick={() => scrollTo("planos")}>Planos</button><button onClick={() => scrollTo("faq")}>FAQ</button><button className="nav-mobile-cta" onClick={() => openAuth("signup")}>Criar conta ↗</button></nav>
        <div className="header-actions"><button className="login-link" onClick={() => openAuth("login")}>ENTRAR</button><button className="header-cta" onClick={() => openAuth("signup")}>COMEÇAR GRÁTIS <ArrowUpRight size={15}/></button></div><button className="menu-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label="Abrir menu">{menuOpen ? <X/> : <Menu/>}</button>
      </header>
      <main>
        <section className="hero wrap"><div className="hero-content"><div className="eyebrow"><i/> YOUR PERSONAL EVOLUTION SYSTEM</div><h1>YOUR NEW ERA<br/>STARTS <span>NOW.</span></h1><p className="hero-sub">Transforme seus hábitos. Evolua sua aparência. Construa sua melhor versão.</p><div className="hero-buttons"><button className="btn-primary" onClick={() => openAuth("signup")}>COMEÇAR MINHA EVOLUÇÃO <ArrowUpRight size={17}/></button><button className="btn-ghost" onClick={() => scrollTo("plataforma")}>EXPLORAR PLATAFORMA ↓</button></div><div className="trust"><ShieldCheck size={17}/> Seu ritmo. Sua jornada. Sua evolução.</div></div>
          <div className="hero-art"><div className="hero-photo"/><div className="photo-shade"/><div className="photo-label"><span>VEKI / EVOLUTION 001</span><span>NO SHORTCUTS.</span></div><div className="float float-top"><Zap size={17}/><div><small>YOUR NEXT LEVEL</small><b>STARTS TODAY</b></div><ArrowUpRight size={16}/></div><div className="float float-bottom"><div className="float-row"><small>DAILY PROGRESS</small><b>01 / 03</b></div><div className="progress"><i/></div><small className="muted">Pequenos passos. Grandes mudanças.</small></div><span className="art-caption">BUILT FOR YOUR NEXT ERA.</span></div><div className="scroll-note"><i/> SCROLL TO EVOLVE</div>
        </section>
        <section className="manifesto wrap" id="manifesto"><div className="kicker">THE VEKI MINDSET <span>/ 001</span></div><div className="manifesto-grid"><h2>Não é sobre ser<br/><em>perfeito.</em> É sobre<br/>não parar de evoluir.</h2><div><p>Uma nova versão não aparece da noite para o dia. Ela é construída nas escolhas pequenas, nos dias comuns e na disciplina que ninguém vê.</p><p>O VEKI reúne ferramentas para você cuidar de si por inteiro — com intenção, equilíbrio e consistência.</p><button className="link-green" onClick={() => scrollTo("plataforma")}>CONHEÇA O MÉTODO ↗</button></div></div><div className="ticker"><span>APPEARANCE</span><i/><span>BODY</span><i/><span>MINDSET</span><i/><span>DISCIPLINE</span></div></section>
        <section className="areas" id="plataforma"><div className="wrap"><div className="section-head"><div><div className="kicker">ONE SYSTEM. EVERY SIDE OF YOU. <span>/ 002</span></div><h2>Evolução em<br/><em>todas as áreas.</em></h2></div><p>Um sistema integrado para transformar intenção em ação — sem atalhos, sem promessas vazias.</p></div><div className="area-grid">{areas.map((area) => <article className="area-card" key={area.key}><div className="area-meta"><span>0{areas.indexOf(area) + 1} / {area.name}</span><area.icon size={22}/></div><div className="area-icon"><area.icon size={27}/></div><h3>{area.title}</h3><p>{area.copy}</p><button onClick={() => openAuth("signup")}>COMEÇAR AGORA <ArrowUpRight size={14}/></button></article>)}</div></div></section>
        <section className="dashboard wrap"><div className="dashboard-copy"><div className="kicker">BUILT FOR CONSISTENCY <span>/ 003</span></div><h2>Seu progresso.<br/><em>Em um só lugar.</em></h2><p>Crie hábitos, conclua missões e acompanhe seus pontos de experiência. Seu painel é pessoal e seus registros ficam salvos na sua conta.</p><ul><li><Check/> Missões diárias e sistema de XP</li><li><Check/> Hábitos organizados por área</li><li><Check/> Progresso salvo na sua conta</li></ul><button className="btn-primary" onClick={() => openAuth("signup")}>CRIAR MINHA CONTA <ArrowRight size={16}/></button></div><div className="mock"><div className="mock-head"><div><small>VEKI / PERSONAL SPACE</small><h3>Your progress<span>.</span></h3><p>Every day is a new opportunity.</p></div><div className="avatar">V</div></div><div className="level"><div><small>CURRENT LEVEL</small><b>01 <span>/ BEGINNER</span></b></div><strong><Zap size={13}/> 120 XP</strong></div><div className="xp"><div><span>YOUR NEXT LEVEL</span><span>120 / 300 XP</span></div><i><b/></i></div><div className="today"><b>Today's focus</b><small>EXAMPLE</small></div>{suggestions.slice(0,3).map((m) => <div className="mission" key={m.title}><span className="unchecked"/><div><b>{m.title}</b><small>{categoryLabel[m.category]}</small></div><strong>+{m.category === "body" ? 30 : 20} XP</strong></div>)}<div className="mock-foot"><Activity size={14}/> CONSISTENCY OVER INTENSITY</div><div className="demo-note">Exemplo ilustrativo. Seu painel terá seus próprios dados.</div></div></section>
        <section className="plans" id="planos"><div className="wrap"><div className="plans-title"><div className="kicker">CHOOSE YOUR PATH <span>/ 004</span></div><h2>Comece no seu ritmo.<br/><em>Vá além.</em></h2><p>Comece gratuitamente. Os recursos Premium serão liberados quando a cobrança segura estiver disponível.</p></div><div className="plans-grid"><article className="plan"><div className="plan-label">FREE</div><h3>R$ 0</h3><small>para começar sua jornada</small><p>O essencial para construir consistência.</p><hr/><ul>{["Dashboard pessoal","Missões e hábitos diários","XP e níveis","Três áreas de evolução"].map((x) => <li key={x}><Check/>{x}</li>)}</ul><button className="btn-outline" onClick={() => openAuth("signup")}>COMEÇAR GRÁTIS <ArrowUpRight size={15}/></button><div className="plan-foot">Sem cartão de crédito.</div></article><article className="plan premium"><div className="popular"><Sparkles size={13}/> EM BREVE</div><div className="plan-label">PREMIUM</div><h3>R$ 9,90 <small>/ mês</small></h3><small>ou R$ 79,90 por ano</small><p>Mais ferramentas para continuar evoluindo.</p><hr/><ul>{["Tudo do plano Free","Desafios e conteúdos extras","Biblioteca de treinos","Estatísticas avançadas","Personalização exclusiva"].map((x) => <li key={x}><Check/>{x}</li>)}</ul><button className="btn-primary" onClick={() => setAuthMessage("O Premium ainda não está disponível para compra. Você pode criar sua conta Free agora.")}>PREMIUM EM BREVE <ArrowUpRight size={15}/></button><div className="plan-foot">Nenhuma cobrança será feita agora.</div></article></div></div></section>
        <section className="faq wrap" id="faq"><div><div className="kicker">GOOD TO KNOW <span>/ 005</span></div><h2>Dúvidas?<br/><em>Sem mistério.</em></h2><p>O que você precisa saber antes de começar sua próxima era.</p></div><div className="faq-list">{[["O que é o VEKI?","Uma plataforma de evolução pessoal que reúne autocuidado, atividade física, hábitos e desenvolvimento da mentalidade."],["Posso começar gratuitamente?","Sim. Crie sua conta e comece a registrar hábitos e missões sem custo."],["O VEKI substitui um profissional de saúde?","Não. O VEKI oferece organização e orientação geral de bem-estar. Não substitui avaliação, diagnóstico ou acompanhamento profissional."],["O Premium já está disponível?","Ainda não. Os preços apresentados são planejados; nenhuma assinatura ou cobrança está ativa neste momento."]].map(([q,a],i) => <div className="faq-item" key={q}><button onClick={() => setFaq(faq === i ? null : i)}>{q}<ChevronDown className={faq === i ? "rotated" : ""}/></button>{faq === i && <p>{a}</p>}</div>)}</div></section>
        <section className="closing wrap" id="comecar"><div className="kicker">THIS IS YOUR MOMENT <span>/ 006</span></div><h2>YOUR NEXT ERA<br/><em>IS WAITING.</em></h2><p>Não espere o momento perfeito. Comece com o que você tem, hoje.</p><button className="btn-primary" onClick={() => openAuth("signup")}>CRIAR CONTA GRÁTIS <ArrowUpRight size={16}/></button><small>Comece sua jornada. Seus dados ficam associados à sua conta.</small></section>
      </main>
      <footer className="footer wrap"><div className="footer-top"><a className="logo" href="#inicio"><span className="logo-v">V</span>VEKI<span className="green">.</span></a><span>BECOME YOUR BEST VERSION.</span><a href="mailto:contato@veki.app">CONTATO ↗</a></div><div className="footer-bottom"><span>© {new Date().getFullYear()} VEKI. ALL RIGHTS RESERVED.</span><span>MADE FOR YOUR NEXT ERA <b>✳</b></span></div></footer>
      {authOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setAuthOpen(false); }}><section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title"><button className="modal-close" onClick={() => setAuthOpen(false)} aria-label="Fechar"><X/></button><div className="kicker">YOUR NEXT ERA STARTS HERE</div><h2 id="auth-title">{authMode === "signup" ? "Crie sua conta." : "Que bom ter você de volta."}</h2><p>{authMode === "signup" ? "Comece sua evolução gratuitamente." : "Entre para continuar sua jornada."}</p>{!isSupabaseConfigured && <p className="inline-alert">Conexão com o Supabase ainda não configurada.</p>}<form onSubmit={handleAuth}>{authMode === "signup" && <label>Seu nome<input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Como podemos chamar você?" maxLength={60} required/></label>}<label>E-mail<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" required/></label><label>Senha<input type="password" autoComplete={authMode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo de 6 caracteres" minLength={6} required/></label>{authMessage && <p className="auth-message" role="status">{authMessage}</p>}{canResendConfirmation && authMode === "signup" && <button type="button" className="auth-switch" onClick={resendConfirmationEmail} disabled={busy}>{busy ? "REENVIANDO..." : "Não recebeu? Reenviar e-mail de confirmação"}</button>}<button className="btn-primary auth-submit" disabled={busy || !isSupabaseConfigured}>{busy ? "AGUARDE..." : authMode === "signup" ? "CRIAR CONTA GRÁTIS" : "ENTRAR"} <ArrowUpRight size={16}/></button></form><button className="auth-switch" onClick={() => { setAuthMode(authMode === "signup" ? "login" : "signup"); setAuthMessage(""); setCanResendConfirmation(false); }}>{authMode === "signup" ? "Já tem uma conta? Entrar" : "Ainda não tem conta? Criar conta"}</button><small className="auth-privacy"><ShieldCheck size={13}/> Seus dados são protegidos por regras de acesso individuais.</small></section></div>}
    </div>
  );
}
export default App;
