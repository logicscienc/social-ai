"use client";
import { useEffect, useState } from "react";
import { FiGrid, FiPlusSquare, FiClock, FiCheck, FiX, FiEdit2, FiRefreshCw, FiZap, FiSave, FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { FaFacebook, FaInstagram } from "react-icons/fa";
import { findUnsupportedClaims } from "@/lib/claims";

type Job = { id: string; platform: string; status: string; attempts: number; error: string | null; scheduledAt: string | null; publishedAt: string | null; createdAt: string };
type Post = { id: string; topic: string; caption: string; hashtags: string[]; cta: string; status: string; business: string; jobs: Job[]; history: { id: string; action: string; createdAt: string }[] };
type Send = (url: string, method: string, body?: object) => Promise<unknown>;

const icons: Record<string, typeof FiGrid> = {
  Dashboard: FiGrid, "Create post": FiPlusSquare, History: FiClock,
  APPROVE: FiCheck, REJECT: FiX, EDIT: FiEdit2, REGENERATE: FiRefreshCw,
};

const color: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  QUEUED: "bg-slate-100 text-slate-700",
  SCHEDULED: "bg-blue-100 text-blue-700",
  PROCESSING: "bg-amber-100 text-amber-700",
  APPROVED: "bg-emerald-100 text-emerald-700",
  PUBLISHED: "bg-emerald-100 text-emerald-700",
  REJECTED: "bg-rose-100 text-rose-700",
  FAILED: "bg-rose-100 text-rose-700",
};

const field = "mt-1 w-full rounded-lg border bg-white p-3 text-sm font-normal text-slate-900 focus:outline-indigo-500";
const soft = "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-40";
const main = "flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm text-white hover:bg-indigo-700 disabled:opacity-40";
const emptyForm = { business: "", topic: "", audience: "", tone: "friendly" };

export default function Home() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState("Dashboard");
  const [tab, setTab] = useState("ALL");
  const [ready, setReady] = useState(false);

  async function load() {
    const res = await fetch("/api/posts");
    if (res.ok) {
      setPosts(await res.json());
      setReady(true);
    }
  }
  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = setInterval(load, 3000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, []);

  async function send(url: string, method: string, body?: object) {
    setBusy(true);
    setMsg("");
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) setMsg(typeof data.error === "string" ? data.error : "Check your input. Business details need at least 10 characters.");
    await load();
    setBusy(false);
    return res.ok;
  }

  async function generate() {
    if (await send("/api/posts", "POST", form)) {
      setForm(emptyForm);
      setView("Dashboard");
    }
  }

  const jobs = posts.flatMap((p) => p.jobs);
  const count = (s: string) => jobs.filter((j) => j.status === s).length;
  const stats = [
    ["Total posts", posts.length, "border-indigo-500 bg-indigo-50"],
    ["Scheduled", count("SCHEDULED"), "border-amber-500 bg-amber-50"],
    ["Published", count("PUBLISHED"), "border-emerald-500 bg-emerald-50"],
    ["Failed", count("FAILED"), "border-rose-500 bg-rose-50"],
  ] as const;
  const history = posts
    .flatMap((p) => p.history.map((h) => ({ ...h, topic: p.topic })))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 md:flex">
      <aside className="border-b bg-white p-4 md:w-56 md:border-b-0 md:border-r">
        <h1 className="text-xl font-bold text-indigo-600">PostPilot</h1>
        <p className="mb-4 text-xs text-slate-500">Mock publishing provider</p>
        <nav className="flex gap-2 md:flex-col">
          {["Dashboard", "Create post", "History"].map((v) => {
            const Icon = icons[v];
            return (
              <button key={v} onClick={() => setView(v)} className={`flex items-center gap-2 px-3 py-2 text-sm border-b-4 md:border-b-0 md:border-r-4 ${view === v ? "border-indigo-600 font-semibold text-indigo-600" : "border-transparent text-slate-600 hover:text-indigo-600"}`}>
                <Icon /> {v}
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="min-w-0 flex-1 space-y-5 p-4 md:p-6">
        <h2 className="text-lg font-semibold">{view}</h2>
        {msg && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{msg}</p>}

        {view === "Dashboard" && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {stats.map(([label, value, style]) => (
                <div key={label} className={`rounded-xl border-l-4 p-4 ${style}`}>
                  <div className="text-2xl font-bold">{value}</div>
                  <div className="text-sm text-slate-600">{label}</div>
                </div>
              ))}
            </div>
            <div className="flex gap-4 border-b text-sm">
              {["ALL", "FACEBOOK", "INSTAGRAM"].map((t) => (
                <button key={t} onClick={() => setTab(t)} className={`border-b-2 pb-2 ${tab === t ? "border-indigo-600 font-semibold" : "border-transparent text-slate-500"}`}>
                  {t[0] + t.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
            {ready ? <Board posts={posts} tab={tab} send={send} busy={busy} /> : <p className="text-sm text-slate-500">Loading posts...</p>}
          </>
        )}

        {view === "Create post" && (
          <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-500">Tell us about your business and AI will draft the post.</p>
            <label className="block text-sm font-medium">
              Business details
              <textarea rows={3} className={field} placeholder="A home bakery selling fresh cakes" value={form.business} onChange={(e) => setForm({ ...form, business: e.target.value })} />
            </label>
            <label className="block text-sm font-medium">
              Topic
              <input className={field} placeholder="Christmas plum cakes" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
            </label>
            <label className="block text-sm font-medium">
              Target audience
              <input className={field} placeholder="Local families" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} />
            </label>
            <label className="block text-sm font-medium">
              Tone
              <select className={`${field} capitalize`} value={form.tone} onChange={(e) => setForm({ ...form, tone: e.target.value })}>
                {["friendly", "professional", "festive", "motivating", "playful"].map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <button className={`${main} w-full justify-center py-3 font-semibold cursor-pointer`} disabled={busy} onClick={generate}>
              <FiZap /> {busy ? "Generating..." : "Generate post"}
            </button>
          </section>
        )}

        {view === "History" && (
          <ul className="mx-auto max-w-2xl space-y-3">
            {history.map((h) => {
              const Icon = icons[h.action] ?? FiClock;
              return (
                <li key={h.id} className="flex items-center gap-3 rounded-xl border bg-white p-4 shadow-sm">
                  <span className="rounded-full bg-indigo-50 p-3 text-indigo-600"><Icon /></span>
                  <div>
                    <p className="text-sm font-semibold">{h.topic}</p>
                    <p className="text-xs capitalize text-slate-500">{h.action.toLowerCase()}, {new Date(h.createdAt).toLocaleString()}</p>
                  </div>
                </li>
              );
            })}
            {!history.length && <li className="text-sm text-slate-500">No activity yet. Approve or edit a post and it will show here.</li>}
          </ul>
        )}
      </main>
    </div>
  );
}

function Badge({ status }: { status: string }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${color[status]}`}>{status[0] + status.slice(1).toLowerCase()}</span>;
}

function Card({ post, send, busy }: { post: Post; busy: boolean; send: Send }) {
  const [edit, setEdit] = useState<{ caption: string; hashtags: string; cta: string } | null>(null);
  const [when, setWhen] = useState("");
  const url = `/api/posts/${post.id}`;
    const text = edit ? `${edit.caption} ${edit.cta} ${edit.hashtags}` : `${post.caption} ${post.cta} ${post.hashtags.join(" ")}`;
  const warnings = findUnsupportedClaims(text, post.business);

  return (
    <article className="space-y-3 rounded-xl border bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-semibold">{post.topic}</h4>
        <Badge status={post.status} />
      </div>

      {edit ? (
        <div className="space-y-2">
          {(["caption", "hashtags", "cta"] as const).map((k) => (
            <label key={k} className="block text-xs capitalize text-slate-500">
              {k}
              <textarea className={field} rows={k === "caption" ? 3 : 2} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />
            </label>
          ))}
          <button className={main} disabled={busy} onClick={async () => {
            await send(url, "PATCH", { action: "EDIT", ...edit, hashtags: edit.hashtags.split(/[\s,#]+/).filter(Boolean) });
            setEdit(null);
          }}><FiSave /> Save</button>
        </div>
      ) : (
        <div className="space-y-1 text-sm">
          <p>{post.caption}</p>
          <p className="text-indigo-600">{post.hashtags.map((h) => `#${h.replace("#", "")}`).join(" ")}</p>
          <p className="font-medium">{post.cta}</p>
        </div>
      )}

            {warnings.length > 0 && (
        <div role="alert" className="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
          {warnings.map((w, i) => <p key={i}>⚠ {w}</p>)}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button className={main} disabled={busy || post.status === "APPROVED"} onClick={() => send(url, "PATCH", { action: "APPROVE" })}><FiCheck /> Approve</button>
        <button className={soft} disabled={busy} onClick={() => send(url, "PATCH", { action: "REJECT" })}><FiX /> Reject</button>
        <button className={soft} onClick={() => setEdit({ caption: post.caption, hashtags: post.hashtags.join(" "), cta: post.cta })}><FiEdit2 /> Edit</button>
        <button className={soft} disabled={busy} onClick={() => send(`${url}/regenerate`, "POST")}><FiRefreshCw /> Regenerate</button>
      </div>

      {post.status === "APPROVED" && (
        <div className="space-y-2 rounded-lg bg-slate-50 p-3">
          <label className="block text-xs text-slate-500">
            Schedule time (leave empty to publish now)
            <input type="datetime-local" className={field} value={when} onChange={(e) => setWhen(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            {(["Facebook", "Instagram"] as const).map((name) => (
              <button key={name} className={main} disabled={busy} onClick={() => send(`${url}/publish`, "POST", { platform: name.toUpperCase(), scheduledAt: when ? new Date(when).toISOString() : undefined })}>
                {name === "Facebook" ? <FaFacebook /> : <FaInstagram />}
                {when ? "Schedule on" : "Publish to"} {name}
              </button>
            ))}
          </div>
        </div>
      )}

      <details className="border-t pt-2 text-sm">
        <summary className="cursor-pointer text-slate-500">Job details and history</summary>
        <div className="mt-2 space-y-2">
          {post.jobs.map((j) => (
            <div key={j.id} className="rounded-lg border p-2">
              <div className="flex justify-between">
                <span className="capitalize">{j.platform.toLowerCase()}</span>
                <Badge status={j.status} />
              </div>
              <p className="text-xs text-slate-500">Attempts: {j.attempts}</p>
              {j.scheduledAt && <p className="text-xs text-slate-500">Scheduled: {new Date(j.scheduledAt).toLocaleString()}</p>}
              {j.publishedAt && <p className="text-xs text-slate-500">Published: {new Date(j.publishedAt).toLocaleString()}</p>}
              {j.error && <p className="text-xs text-rose-600">{j.error}</p>}
            </div>
          ))}
          {post.history.map((h) => (
            <p key={h.id} className="text-xs text-slate-500">{h.action.toLowerCase()}, {new Date(h.createdAt).toLocaleString()}</p>
          ))}
        </div>
      </details>
    </article>
  );
}

function Board({ posts, tab, send, busy }: { posts: Post[]; tab: string; busy: boolean; send: Send }) {
  const [week, setWeek] = useState(0);
  const [picked, setPicked] = useState("");

  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + week * 7);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });

  const items = posts
    .flatMap((post) => post.jobs.map((job) => ({ post, job, date: new Date(job.scheduledAt ?? job.publishedAt ?? job.createdAt) })))
    .filter((x) => tab === "ALL" || x.job.platform === tab)
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  const selected = posts.find((p) => p.id === picked);
  const drafts = posts.filter((p) => !p.jobs.length);
  const arrow = "flex h-8 w-8 items-center justify-center rounded-full border bg-white hover:bg-slate-50";

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="flex items-center justify-between border-b p-3">
          <h3 className="font-semibold">Week of {days[0].toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</h3>
          <div className="flex gap-2">
            <button className={arrow} aria-label="Previous week" onClick={() => setWeek(week - 1)}><FiChevronLeft /></button>
            <button className={arrow} aria-label="Next week" onClick={() => setWeek(week + 1)}><FiChevronRight /></button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <div className="grid divide-y md:min-w-[840px] md:grid-cols-7 md:divide-x md:divide-y-0">
            {days.map((d) => {
              const list = items.filter((x) => x.date.toDateString() === d.toDateString());
              const today = d.toDateString() === new Date().toDateString();
              return (
                <div key={d.toDateString()} className="md:min-h-72">
                  <div className={`border-b p-2 ${today ? "bg-indigo-50 text-indigo-700" : ""}`}>
                    <div className="flex justify-between text-sm font-semibold">
                      <span>{d.toLocaleDateString(undefined, { weekday: "short" })}</span>
                      <span>{d.getDate()}</span>
                    </div>
                    <p className="text-xs text-slate-500">{list.length} {list.length === 1 ? "post" : "posts"}</p>
                  </div>
                  <div className="space-y-2 p-2">
                    {list.map(({ post, job, date }) => (
                      <button key={job.id} onClick={() => setPicked(post.id)} className="block w-full space-y-1 rounded-lg border bg-white p-2 text-left text-xs shadow-sm hover:border-indigo-400">
                        <span className="line-clamp-2 font-semibold">{post.topic}</span>
                        <span className="flex items-center gap-1 text-slate-500">
                          {job.platform === "FACEBOOK" ? <FaFacebook className="text-blue-600" /> : <FaInstagram className="text-pink-600" />}
                          {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                        <Badge status={job.status} />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-slate-900/40 p-4" onClick={() => setPicked("")}>
          <div role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end">
              <button className="flex items-center gap-1 px-2 py-1 text-sm text-indigo-600" onClick={() => setPicked("")}><FiX /> Close</button>
            </div>
            <Card key={selected.id} post={selected} send={send} busy={busy} />
          </div>
        </div>
      )}

      <h3 className="font-semibold">Drafts and approvals</h3>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {drafts.map((p) => <Card key={p.id} post={p} send={send} busy={busy} />)}
      </div>
      {!drafts.length && <p className="text-sm text-slate-500">No drafts waiting. Open “Create post” to make one.</p>}
    </div>
  );
}
