import { z } from 'zod';

export const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
export const shortDate = (date: string) => new Date(date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
export const STORAGE_KEY = 'xtack-local-v1';
const cents = z.number().int().nonnegative().max(100000000);
const depositSchema = z.object({ id: z.string(), amount: cents, date: z.string(), source: z.string() });
const goalSchema = z.object({ id: z.string(), name: z.string().min(1), target: cents.positive(), saved: cents, emoji: z.string(), deadline: z.string(), weekly: cents.positive(), deposits: z.array(depositSchema) });
const taskSchema = z.object({ id: z.string(), name: z.string(), by: z.string(), kind: z.enum(['money', 'autonomy']), amount: cents });
const rewardSchema = z.object({ id: z.string(), name: z.string(), emoji: z.string(), kind: z.enum(['money', 'level']), cost: cents });
const requestSchema = z.object({ id: z.string(), type: z.enum(['task', 'reward']), itemId: z.string(), name: z.string(), kind: z.enum(['money', 'autonomy', 'level']), amount: cents, status: z.enum(['pending', 'approved', 'conversation']), date: z.string() });
export const stateSchema = z.object({
  version: z.literal(1), name: z.string().min(1), age: z.number().int().min(12).max(15), avatar: z.number().int().min(0).max(3),
  autonomy: cents, free: cents, gift: cents, goals: z.array(goalSchema).min(1), tasks: z.array(taskSchema), rewards: z.array(rewardSchema), requests: z.array(requestSchema),
  missionDone: z.boolean(), missionPrices: z.array(cents),
  squad: z.object({ name: z.string(), target: cents.positive(), saved: cents, members: z.array(z.object({ name: z.string(), achievement: z.string(), avatar: z.number().int().min(0).max(3), reaction: z.string() })) }),
  allowance: cents, payday: z.number().int().min(1).max(28), interestRate: z.number().min(0).max(100), nextInterest: z.string(), lastAllowance: z.string(), pin: z.string().regex(/^\d{4}$/),
  actions: z.array(z.object({ id: z.string(), type: z.enum(['deposit', 'compare', 'purchase', 'transfer', 'interest', 'allowance']), amount: cents, date: z.string(), note: z.string() })),
});
export type XtackState = z.infer<typeof stateSchema>;
export type Goal = XtackState['goals'][number];
export type Reward = XtackState['rewards'][number];
export type Jar = 'meta' | 'free' | 'gift';
export const jarNames: Record<Jar, string> = { meta: 'Meta', free: 'Livre', gift: 'Presente' };
export const thresholds = [0, 100, 250, 450, 700];
export function autonomyLevel(points: number) { return Math.min(5, thresholds.filter(t => points >= t).length); }
export function metaBalance(state: XtackState) { return state.goals.reduce((sum, goal) => sum + goal.saved, 0); }
export function totalBalance(state: XtackState) { return metaBalance(state) + state.free + state.gift; }
export function monthlyYield(saved: number, rate: number) { return Math.round(saved * rate / 100); }
export function weeksLeft(goal: Goal) { return Math.ceil(Math.max(0, goal.target - goal.saved) / goal.weekly); }
const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();
export function initialState(): XtackState {
  const due = new Date(); due.setDate(due.getDate() + 12);
  const historyDate = new Date(); historyDate.setDate(historyDate.getDate() - 7);
  return {
    version: 1, name: 'Lucas', age: 13, avatar: 0, autonomy: 140, free: 8500, gift: 2500,
    goals: [{ id: 'console', name: 'Console', target: 180000, saved: 64000, emoji: '🎮', deadline: '', weekly: 5000, deposits: [{ id: 'start', amount: 59000, date: historyDate.toISOString(), source: 'Já guardado' }, { id: 'week', amount: 5000, date: now(), source: 'Mesada' }] }],
    tasks: [{ id: 'bed', name: 'Organizar o quarto', by: 'Pai', kind: 'money', amount: 1000 }, { id: 'study', name: 'Planejar a semana de estudos', by: 'Mãe', kind: 'autonomy', amount: 15 }, { id: 'dishes', name: 'Cuidar da louça do jantar', by: 'Responsável', kind: 'money', amount: 1500 }],
    rewards: [{ id: 'movie', name: 'Escolher o filme da sexta', emoji: '🎬', kind: 'level', cost: 2 }, { id: 'ice', name: 'Sorvete no fim de semana', emoji: '🍦', kind: 'money', cost: 1500 }, { id: 'trip', name: 'Passeio com a família', emoji: '🎟️', kind: 'level', cost: 3 }],
    requests: [], missionDone: false, missionPrices: [],
    squad: { name: 'Rolê no parque', target: 60000, saved: 36000, members: [{ name: 'Bia', achievement: 'Guardou na meta', avatar: 1, reaction: '' }, { name: 'Rafa', achievement: 'Missão concluída', avatar: 2, reaction: '' }, { name: 'Davi', achievement: 'Primeira meta batida', avatar: 3, reaction: '' }, { name: 'Ana', achievement: 'Comparou preços', avatar: 0, reaction: '' }, { name: 'Gui', achievement: 'Uma semana no foco', avatar: 2, reaction: '' }, { name: 'Léo', achievement: 'Guardou na meta', avatar: 1, reaction: '' }] },
    allowance: 5000, payday: 5, interestRate: 10, nextInterest: due.toISOString(), lastAllowance: '', pin: '1234',
    actions: [{ id: 'seed-action', type: 'deposit', amount: 5000, date: now(), note: 'Mesada para Console' }],
  };
}
export function readState(raw: string | null): XtackState { if (raw) { try { return stateSchema.parse(JSON.parse(raw)); } catch { /* Invalid local data uses the example again. */ } } return initialState(); }
function log(state: XtackState, type: XtackState['actions'][number]['type'], amount: number, note: string): XtackState { return { ...state, actions: [{ id: id(), type, amount, date: now(), note }, ...state.actions] }; }
export function deposit(state: XtackState, goalId: string, amount: number): XtackState {
  const goal = state.goals.find(g => g.id === goalId);
  if (!goal || !Number.isInteger(amount) || amount <= 0 || amount > state.free || amount > goal.target - goal.saved) return state;
  return log({ ...state, free: state.free - amount, goals: state.goals.map(g => g.id === goalId ? { ...g, saved: g.saved + amount, deposits: [{ id: id(), amount, date: now(), source: 'Pote Livre' }, ...g.deposits] } : g) }, 'deposit', amount, goal.name);
}
function withdrawMeta(state: XtackState, amount: number): XtackState {
  let remaining = amount;
  return { ...state, goals: state.goals.map(goal => { const taken = Math.min(remaining, goal.saved); remaining -= taken; return { ...goal, saved: goal.saved - taken, deposits: taken ? [{ id: id(), amount: taken, date: now(), source: 'Saída da meta' }, ...goal.deposits] : goal.deposits }; }) };
}
export function transfer(state: XtackState, from: Jar, to: Jar, amount: number): XtackState {
  if (from === to || !Number.isInteger(amount) || amount <= 0 || amount > (from === 'meta' ? metaBalance(state) : state[from])) return state;
  let next = from === 'meta' ? withdrawMeta(state, amount) : { ...state, [from]: state[from] - amount };
  if (to === 'meta') { const main = next.goals[0]; if (!main) return state; next = { ...next, goals: next.goals.map(g => g.id === main.id ? { ...g, saved: g.saved + amount, deposits: [{ id: id(), amount, date: now(), source: `Pote ${jarNames[from]}` }, ...g.deposits] } : g) }; }
  else next = { ...next, [to]: next[to] + amount };
  return log(next, to === 'meta' ? 'deposit' : 'transfer', amount, `${jarNames[from]} → ${jarNames[to]}`);
}
export function requestTask(state: XtackState, taskId: string): XtackState {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task || state.requests.some(r => r.type === 'task' && r.itemId === taskId)) return state;
  return { ...state, requests: [{ id: id(), type: 'task', itemId: task.id, name: task.name, kind: task.kind, amount: task.amount, status: 'pending', date: now() }, ...state.requests] };
}
export function requestReward(state: XtackState, rewardId: string): XtackState {
  const reward = state.rewards.find(r => r.id === rewardId);
  if (!reward || state.requests.some(r => r.itemId === rewardId && r.status !== 'approved') || (reward.kind === 'level' ? autonomyLevel(state.autonomy) < reward.cost : metaBalance(state) < reward.cost)) return state;
  return { ...state, requests: [{ id: id(), type: 'reward', itemId: reward.id, name: reward.name, kind: reward.kind, amount: reward.cost, status: 'pending', date: now() }, ...state.requests] };
}
export function approve(state: XtackState, requestId: string): XtackState {
  const request = state.requests.find(r => r.id === requestId);
  if (!request || request.status === 'approved') return state;
  let next = state;
  if (request.type === 'task') next = request.kind === 'money' ? { ...state, free: state.free + request.amount } : { ...state, autonomy: state.autonomy + request.amount };
  else if (request.kind === 'money') { if (metaBalance(state) < request.amount) return state; next = log(withdrawMeta(state, request.amount), 'purchase', request.amount, request.name); }
  else if (autonomyLevel(state.autonomy) < request.amount) return state;
  return { ...next, requests: next.requests.map(r => r.id === requestId ? { ...r, status: 'approved' } : r) };
}
export function completeMission(state: XtackState, prices: number[], chosen: number): XtackState {
  if (state.missionDone || prices.length !== 3 || prices.some(p => !Number.isInteger(p) || p <= 0) || prices[chosen] !== Math.min(...prices)) return state;
  return log({ ...state, missionDone: true, missionPrices: prices, autonomy: state.autonomy + 30 }, 'compare', 0, 'Comparou o console em 3 lojas');
}
export function recordPurchase(state: XtackState, amount: number, note: string): XtackState {
  if (!Number.isInteger(amount) || amount <= 0 || amount > state.free || !note.trim()) return state;
  return log({ ...state, free: state.free - amount }, 'purchase', amount, note);
}
export function applyInterest(state: XtackState, today = new Date()): XtackState {
  if (today.getTime() < new Date(state.nextInterest).getTime()) return state;
  const nextDate = new Date(today); nextDate.setMonth(nextDate.getMonth() + 1);
  const amount = monthlyYield(metaBalance(state), state.interestRate);
  return log({ ...state, nextInterest: nextDate.toISOString(), goals: state.goals.map(g => { const earned = monthlyYield(g.saved, state.interestRate); return { ...g, saved: g.saved + earned, deposits: earned ? [{ id: id(), amount: earned, date: today.toISOString(), source: 'Juros da família' }, ...g.deposits] : g.deposits }; }) }, 'interest', amount, 'Rendimento mensal');
}
export function recordAllowance(state: XtackState, today = new Date()): XtackState {
  const month = `${today.getFullYear()}-${today.getMonth()}`;
  if (state.lastAllowance === month || today.getDate() < state.payday) return state;
  return log({ ...state, lastAllowance: month, free: state.free + state.allowance }, 'allowance', state.allowance, 'Mesada registrada');
}
