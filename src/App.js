import { useEffect, useMemo, useState } from "react";

// 학생 친화 가계부 미니앱 (로컬 스토리지 기반)
// - 수입/지출 기록
// - 월간 목표/진척도
// - 간단한 주간 스트릭/친구 랭킹(모의 데이터)
// - 전액 클라이언트, 로그인/서버 없이 데모 가능

const CATEGORIES = [
  "간식", "교통", "쇼핑", "게임/구독", "학용품", "외식", "기타"
];

function currency(n) {
  if (Number.isNaN(n)) return "0";
  return n.toLocaleString();
}

function todayISO() {
  const d = new Date();
  d.setHours(0,0,0,0);
  return d.toISOString().slice(0,10);
}

function startOfMonth(date = new Date()){
  const d = new Date(date);
  d.setDate(1); d.setHours(0,0,0,0);
  return d;
}

function endOfMonth(date = new Date()){
  const d = new Date(date.getFullYear(), date.getMonth()+1, 0);
  d.setHours(23,59,59,999);
  return d;
}

const STORAGE_KEY = "moneytree_state_v1";

export default function App(){
  const [state, setState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : {
      goalMonthlyBudget: 50000, // 월 목표 지출(원)
      transactions: [
        // seed 예시
        { id: crypto.randomUUID(), date: todayISO(), title: "편의점", amount: -2500, category: "간식" },
        { id: crypto.randomUUID(), date: todayISO(), title: "용돈", amount: 20000, category: "기타" }
      ],
      friends: [
        { name: "민수", thisMonthSpend: 12300 },
        { name: "지영", thisMonthSpend: 8800 },
        { name: "현우", thisMonthSpend: 15700 },
      ]
    };
  });

  const [form, setForm] = useState({
    date: todayISO(),
    title: "",
    amount: "",
    category: CATEGORIES[0],
    type: "expense" // expense | income
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const monthRange = useMemo(() => {
    const now = new Date();
    return { from: startOfMonth(now), to: endOfMonth(now) };
  }, []);

  const monthTx = useMemo(() => {
    return state.transactions.filter(t => {
      const d = new Date(t.date);
      return d >= monthRange.from && d <= monthRange.to;
    });
  }, [state.transactions, monthRange]);

  const monthIncome = useMemo(() => monthTx.filter(t=>t.amount>0).reduce((a,b)=>a+b.amount,0), [monthTx]);
  const monthExpense = useMemo(() => monthTx.filter(t=>t.amount<0).reduce((a,b)=>a+Math.abs(b.amount),0), [monthTx]);
  const remainBudget = Math.max(0, state.goalMonthlyBudget - monthExpense);
  const progress = Math.min(100, Math.round((monthExpense / state.goalMonthlyBudget) * 100));

  const byCategory = useMemo(() => {
    const m = {};
    for (const c of CATEGORIES) m[c]=0;
    for (const t of monthTx){ if (t.amount<0) m[t.category] += Math.abs(t.amount); }
    // 상위 3개만
    return Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,3);
  }, [monthTx]);

  const weekStreak = useMemo(() => {
    // 최근 7일 중 기록한 날 수
    const set = new Set(state.transactions.map(t=>t.date));
    let count = 0;
    for (let i=0;i<7;i++){
      const d = new Date();
      d.setDate(d.getDate()-i);
      const key = d.toISOString().slice(0,10);
      if (set.has(key)) count++;
    }
    return count;
  }, [state.transactions]);

  function addTx(e){
    e.preventDefault();
    const raw = Number(form.amount);
    if (!raw) return;
    const amount = form.type === "expense" ? -Math.abs(raw) : Math.abs(raw);
    const tx = { id: crypto.randomUUID(), date: form.date, title: form.title || (amount<0?"지출":"수입"), amount, category: form.category };
    setState(s=> ({...s, transactions: [tx, ...s.transactions] }));
    setForm(f=> ({...f, title: "", amount: ""}));
  }

  function deleteTx(id){
    setState(s=> ({...s, transactions: s.transactions.filter(t=>t.id!==id)}));
  }

  function resetDemo(){
    if (!window.confirm("모든 기록을 초기화할까요?")) return;
    localStorage.removeItem(STORAGE_KEY);
    window.location.reload();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-6">
      <div className="max-w-4xl mx-auto grid gap-6">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">머니트리 · 학생용 가계부</h1>
          <div className="flex gap-2">
            <button onClick={resetDemo} className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-sm">데모 초기화</button>
          </div>
        </header>

        {/* 요약 카드 */}
        <div className="grid md:grid-cols-3 gap-4">
          <Card title="이번 달 수입" value={`${currency(monthIncome)}원`} sub="용돈/알바/기타" />
          <Card title="이번 달 지출" value={`${currency(monthExpense)}원`} sub={`목표 ${currency(state.goalMonthlyBudget)}원`} />
          <Card title="스트릭" value={`${weekStreak}일/7일`} sub="최근 7일 기록" />
        </div>

        {/* 목표/진척도 */}
        <div className="p-4 rounded-2xl bg-white shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold">월 지출 목표</h2>
            <div className="text-sm text-slate-500">남은 예산: <b className="text-slate-700">{currency(remainBudget)}원</b></div>
          </div>
          <div className="flex items-center gap-3">
            <input type="range" min={10000} max={500000} step={10000}
              className="w-full"
              value={state.goalMonthlyBudget}
              onChange={e=> setState(s=> ({...s, goalMonthlyBudget: Number(e.target.value)}))}
            />
            <div className="w-28 text-right font-medium">{currency(state.goalMonthlyBudget)}원</div>
          </div>
          <div className="mt-3 h-3 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-400" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-sm text-slate-600">이번 달 지출이 목표의 <b>{progress}%</b>예요.</p>
        </div>

        {/* 입력 폼 */}
        <div className="p-4 rounded-2xl bg-white shadow-sm">
          <h2 className="font-semibold mb-3">기록 추가</h2>
          <form onSubmit={addTx} className="grid md:grid-cols-5 gap-2 items-end">
            <div className="md:col-span-1">
              <label className="block text-sm mb-1">날짜</label>
              <input type="date" value={form.date} onChange={e=>setForm({...form, date:e.target.value})} className="w-full border rounded-xl px-3 py-2"/>
            </div>
            <div className="md:col-span-1">
              <label className="block text-sm mb-1">구분</label>
              <select value={form.type} onChange={e=>setForm({...form, type:e.target.value})} className="w-full border rounded-xl px-3 py-2">
                <option value="expense">지출</option>
                <option value="income">수입</option>
              </select>
            </div>
            <div className="md:col-span-1">
              <label className="block text-sm mb-1">항목</label>
              <select value={form.category} onChange={e=>setForm({...form, category:e.target.value})} className="w-full border rounded-xl px-3 py-2">
                {CATEGORIES.map(c=> <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="md:col-span-1">
              <label className="block text-sm mb-1">금액(원)</label>
              <input type="number" inputMode="numeric" placeholder="예: 2500" value={form.amount}
                onChange={e=>setForm({...form, amount:e.target.value})}
                className="w-full border rounded-xl px-3 py-2" />
            </div>
            <div className="md:col-span-1">
              <label className="block text-sm mb-1">메모</label>
              <input type="text" placeholder="예: 편의점" value={form.title}
                onChange={e=>setForm({...form, title:e.target.value})}
                className="w-full border rounded-xl px-3 py-2" />
            </div>
            <div className="md:col-span-5">
              <button className="px-4 py-2 rounded-xl bg-emerald-500 text-white hover:bg-emerald-600">추가</button>
            </div>
          </form>
        </div>

        {/* 분석 */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-white shadow-sm">
            <h2 className="font-semibold mb-2">이번 달 소비 Top 3</h2>
            <ul className="space-y-2">
              {byCategory.map(([cat, sum]) => (
                <li key={cat} className="flex items-center justify-between border rounded-xl px-3 py-2">
                  <span>{cat}</span>
                  <b>{currency(sum)}원</b>
                </li>
              ))}
              {byCategory.length===0 && <p className="text-sm text-slate-500">아직 데이터가 충분하지 않아요.</p>}
            </ul>
          </div>
          <div className="p-4 rounded-2xl bg-white shadow-sm">
            <h2 className="font-semibold mb-2">친구 절약 랭킹(모의)</h2>
            <ol className="space-y-2">
              {[...state.friends].sort((a,b)=>a.thisMonthSpend-b.thisMonthSpend).map((f,i)=> (
                <li key={f.name} className="flex items-center justify-between border rounded-xl px-3 py-2">
                  <span className="flex items-center gap-2"><Badge>{i+1}</Badge>{f.name}</span>
                  <span className="text-sm text-slate-600">지출 {currency(f.thisMonthSpend)}원</span>
                </li>
              ))}
            </ol>
            <p className="text-xs text-slate-500 mt-2">* 실제 연동 전까지는 모의 데이터가 표시됩니다.</p>
          </div>
        </div>

        {/* 내역 */}
        <div className="p-4 rounded-2xl bg-white shadow-sm">
          <h2 className="font-semibold mb-3">최근 내역</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="py-2">날짜</th>
                  <th>구분</th>
                  <th>항목</th>
                  <th>메모</th>
                  <th className="text-right">금액</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {state.transactions.map(t=> (
                  <tr key={t.id} className="border-t">
                    <td className="py-2">{t.date}</td>
                    <td>{t.amount<0?"지출":"수입"}</td>
                    <td>{t.category}</td>
                    <td>{t.title}</td>
                    <td className={`text-right ${t.amount<0?"text-red-600":"text-emerald-600"}`}>{t.amount<0?"-":"+"}{currency(Math.abs(t.amount))}원</td>
                    <td className="text-right"><button onClick={()=>deleteTx(t.id)} className="text-slate-400 hover:text-red-500">삭제</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <footer className="text-xs text-slate-500 text-center pb-8">
          © 2025 MoneyTree • Demo · 교육용. 학교 수업 연계/확장 기능 추가 가능(Google 로그인, 과제 챌린지, PWA 설치, 교사 대시보드 등)
        </footer>
      </div>
    </div>
  );
}

function Card({ title, value, sub }){
  return (
    <div className="p-4 rounded-2xl bg-white shadow-sm">
      <div className="text-sm text-slate-500">{title}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
    </div>
  );
}

function Badge({ children }){
  return (
    <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-slate-200 text-slate-700 text-xs font-semibold">{children}</span>
  );
}
