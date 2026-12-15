export interface Practice {
  id: string;
  title: string;
  category: string;
  language: string;
  started: number;
  seconds: number;
  runs: number;
  tests: number;
  submissions: number;
  fixes: number;
  state: string;
}
export function recent(uid: string): Practice[] {
  return JSON.parse(localStorage.getItem("lab:history:" + uid) || "[]");
}
export function savePractice(uid: string, row: Practice) {
  const rows = recent(uid).filter((r) => r.id !== row.id);
  localStorage.setItem("lab:history:" + uid, JSON.stringify([row, ...rows].slice(0, 100)));
}
