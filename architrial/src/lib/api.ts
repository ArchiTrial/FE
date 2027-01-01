// Điểm gắn API duy nhất. Khi backend sẵn sàng, đổi TỪNG nguồn bên dưới, ví dụ:
//   assignedClasses: rest("/classes")   (cần biến môi trường VITE_API_URL)
// rest() đọc bằng GET và ghi cả tập bằng PUT. Đăng nhập, mật khẩu và phân quyền phải do máy chủ xử lý,
// không gắn "accounts" bằng rest().
import { load, persist } from "./model";

export type Key = "accounts" | "records" | "system" | "assignedClasses";
export type Source = { load(): Promise<any>; save(value: any, all: any): Promise<void> };

const local = (key: Key): Source => ({
  async load() {
    return load()?.[key];
  },
  async save(_, all) {
    persist(all);
  },
});
export const rest = (path: string, base = (import.meta as any).env.VITE_API_URL): Source => {
  const call = async (init?: RequestInit) => {
    const res = await fetch(base + path, { credentials: "include", ...init });
    if (!res.ok) throw new Error(res.status + " " + path);
    return res;
  };
  return {
    async load() {
      return (await call()).json();
    },
    async save(value) {
      await call({
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
    },
  };
};
export const sources: Record<Key, Source> = {
  accounts: local("accounts"),
  records: local("records"),
  system: local("system"),
  assignedClasses: local("assignedClasses"),
};

const keys = Object.keys(sources) as Key[];
let last: any = {};
export async function loadState() {
  const values = await Promise.all(keys.map((k) => sources[k].load()));
  return (last = Object.fromEntries(keys.map((k, i) => [k, values[i]])));
}
export async function saveState(state: any) {
  const changed = keys.filter((k) => last[k] !== state[k]);
  last = state;
  await Promise.all(changed.map((k) => sources[k].save(state[k], state)));
}
