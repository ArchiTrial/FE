import { useState, useRef } from "react";
import { Plus, Download, Upload } from "lucide-react";
import { Modal, Badge } from "@/components/ui";
import { uid, now, defaults, names, categories, provider } from "@/lib/model";
import {
  Choices,
  Grid,
  Detail,
  Flag,
  Confirm,
  EditorForm,
  date,
  csv,
} from "@/components/DataGrid";
import { schemas, titles, details, validateSim, isCatalogUsed } from "./configSchemas";

export default function Collection({ ctx, field }) {
  const { system, commit, account, can, page, records, log, notify } = ctx;
  const fileRef = useRef<HTMLInputElement>(null);
  const rows = system[field];
  const schema = schemas[field];
  const title = titles[field];
  const catalog = field === "catalog";
  const ai = field === "providers";
  const scenario = field === "scenarios";
  const primary = system.primary;

  const [mode, setMode] = useState("");
  const [item, setItem] = useState<any>({});
  const [archived, setArchived] = useState(false);
  const [result, setResult] = useState("");
  const [rollbackTarget, setRollbackTarget] = useState<any>(null);

  const close = () => {
    setMode("");
    setRollbackTarget(null);
  };
  const open = (m, v) => {
    setItem(v);
    setMode(m);
    setResult("");
    setRollbackTarget(null);
  };

  function save(v, action) {
    const { key, ...safe } = v;
    const old = rows.find((r) => r.id === v.id);
    const entry = {
      ...safe,
      name: safe.name.trim(),
      id: v.id || uid(field.slice(0, 2).toUpperCase()),
      version: (old?.version || 0) + 1,
      ...(ai ? { configured: !!key?.trim() || !!v.configured } : {}),
    };
    const next = old ? rows.map((r) => (r === old ? entry : r)) : [...rows, entry];
    const versions = catalog
      ? [
          {
            field,
            id: entry.id,
            version: entry.version,
            before: old,
            after: entry,
            time: now(),
            actor: account.name,
          },
          ...system.versions,
        ]
      : system.versions;
    commit(
      {
        [field]: next,
        versions,
        ...(ai && !primary && entry.enabled ? { primary: entry.id } : {}),
      },
      action + " " + title,
      entry.name,
    );
    close();
  }

  function validate(d) {
    if (
      rows.some(
        (x) =>
          x.id !== d.id &&
          (x.name.toLowerCase() === d.name.trim().toLowerCase() ||
            (catalog && x.code.toLowerCase() === d.code.trim().toLowerCase())),
      )
    )
      return "Tên hoặc mã đã tồn tại.";
    if (catalog) {
      if (
        ["cap", "time", "cpu", "ram", "queue", "delay"].some(
          (k) => !Number.isFinite(+d[k]) || +d[k] < 0,
        )
      )
        return "Thông số mô phỏng không được âm.";
      if (+d.cpu > system.settings.maxCpu || +d.ram > system.settings.maxRam)
        return `CPU/RAM vượt hạn mức nền tảng (${system.settings.maxCpu} CPU · ${system.settings.maxRam} GB RAM).`;
    }
    if (scenario) return validateSim(d, system.settings);
    if (ai) {
      let url: URL;
      try {
        url = new URL(d.endpoint);
      } catch {
        return "API Endpoint không hợp lệ.";
      }
      if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
        return "Dùng HTTPS, không kèm thông tin xác thực.";
      if (d.fallback?.trim() && d.fallback.trim().toLowerCase() === d.model?.trim().toLowerCase())
        return "Mô hình dự phòng nên khác mô hình chính.";
      if (d.id === primary && !d.enabled) return "Chọn nhà cung cấp mặc định khác trước khi tắt.";
    }
    return "";
  }

  function test(model) {
    const reason = !system.ai.enabled
      ? "AI toàn hệ thống đang tắt"
      : !item.enabled
        ? "Nhà cung cấp đang tắt"
        : !item.configured
          ? "Chưa đặt API Key thử nghiệm"
          : model && item.model.toLowerCase().includes("invalid")
            ? "Tên mô hình không hợp lệ"
            : "";
    const ok = !reason;
    const req = {
      time: now(),
      name: item.name,
      model: item.model,
      action: model ? "Thử mô hình" : "Thử kết nối",
      tokens: ok && model ? 146 : 0,
      result: ok ? "Thành công" : "Thất bại",
      detail: ok
        ? model
          ? "Phản hồi thử nghiệm hợp lệ (mô phỏng)"
          : "Kết nối mô phỏng thành công"
        : reason,
    };
    ctx.setSystem((prev) => ({ ...prev, requests: [req, ...prev.requests] }));
    log(account, req.action, "ai", item.name, req.detail, req.result);
    setResult(
      ok
        ? model
          ? "Mô hình phản hồi thành công · 146 token."
          : "Kết nối mô phỏng thành công."
        : "Thất bại · " + reason,
    );
  }

  const blank = catalog
    ? { ...defaults[2], name: "", code: "", id: "" }
    : ai
      ? { ...provider, name: "", configured: false }
      : scenario
        ? { ...(system.scenarios[0] || system.simulation), name: "", id: "", archived: false }
        : { name: "", body: "" };
  const isDefault = ai && primary === item.id;
  const isBuiltIn = catalog && defaults.some((d) => d.id === item.id);

  async function importCatalog(file?: File) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed)) throw 0;
      const codes = new Set(rows.map((r) => r.code.toLowerCase()));
      const namesSet = new Set(rows.map((r) => r.name.toLowerCase()));
      let skipped = 0;
      const num = (v, min = 0, max = 1000000) =>
        typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
      const added: any[] = [];
      parsed.forEach((x) => {
        if (
          !x ||
          typeof x.name !== "string" ||
          !x.name.trim() ||
          typeof x.code !== "string" ||
          !x.code.trim()
        ) {
          skipped++;
          return;
        }
        const c = x.code.trim().toUpperCase();
        const n = x.name.trim();
        if (codes.has(c.toLowerCase()) || namesSet.has(n.toLowerCase())) {
          skipped++;
          return;
        }
        const cap = num(x.cap ?? defaults[2].cap, 1);
        const time = num(x.time ?? defaults[2].time, 0);
        const cpu = num(x.cpu ?? defaults[2].cpu, 1, system.settings.maxCpu);
        const ram = num(x.ram ?? defaults[2].ram, 1, system.settings.maxRam);
        const queue = num(x.queue ?? defaults[2].queue, 0);
        const delay = num(x.delay ?? defaults[2].delay, 0);
        if ([cap, time, cpu, ram, queue, delay].some((v) => v === null)) {
          skipped++;
          return;
        }
        codes.add(c.toLowerCase());
        namesSet.add(n.toLowerCase());
        added.push({
          ...defaults[2],
          ...x,
          cap,
          time,
          cpu,
          ram,
          queue,
          delay,
          id: uid("CA"),
          name: n,
          code: c,
          category: categories.includes(x.category) ? x.category : categories[1],
          icon: names.includes(x.icon) ? x.icon : names[2],
          enabled: x.enabled !== false,
          archived: false,
          version: 1,
        });
      });
      if (!added.length)
        return notify(
          `Không có thành phần mới hợp lệ (bỏ qua ${skipped} mục trùng hoặc sai thông số).`,
        );
      commit(
        { catalog: [...rows, ...added] },
        "Nhập danh mục JSON",
        `${added.length} thành phần (bỏ qua ${skipped})`,
      );
    } catch {
      notify("Tệp JSON danh mục không hợp lệ.");
    }
  }

  function execute() {
    if (mode === "Khôi phục mặc định") {
      const next = rows.map((r, i) =>
        defaults[i] ? { ...defaults[i], version: r.version + 1 } : r,
      );
      commit({ catalog: next }, mode, "Danh mục");
      close();
    } else if (mode === "Đặt mặc định") {
      commit({ primary: item.id }, mode, item.name);
      close();
    } else if (mode === "Xóa" && !catalog && !scenario) {
      commit({ [field]: rows.filter((r) => r.id !== item.id) }, "Xóa " + title, item.name);
      close();
    } else
      save(
        ["Bật", "Tắt"].includes(mode)
          ? { ...item, enabled: !item.enabled }
          : { ...item, archived: !item.archived },
        mode,
      );
  }

  const idx = rows.indexOf(item);
  const used = catalog && isCatalogUsed(records, idx);

  return (
    <>
      <div className="row flex-wrap justify-between">
        <h2>{title[0].toUpperCase() + title.slice(1)}</h2>
        <div className="row flex-wrap">
          {catalog && (
            <>
              <input
                ref={fileRef}
                type="file"
                hidden
                accept="application/json,.json"
                onChange={(e) => {
                  importCatalog(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <button disabled={!can(page, 7)} onClick={() => open("Khôi phục mặc định", {})}>
                Khôi phục mặc định
              </button>
              <button disabled={!can(page, 1)} onClick={() => fileRef.current?.click()}>
                <Upload />
                Nhập JSON
              </button>
              <button
                disabled={!can(page, 6)}
                onClick={() => {
                  const keys = Object.keys(defaults[0]);
                  csv("catalog", [keys, ...rows.map((r) => keys.map((k) => r[k]))]);
                  log(account, "Xuất CSV", page, "Danh mục");
                }}
              >
                <Download />
                Xuất CSV
              </button>
            </>
          )}
          <button className="primary" disabled={!can(page, 1)} onClick={() => open("Tạo", blank)}>
            <Plus />
            Tạo {title}
          </button>
        </div>
      </div>

      {(catalog || scenario) && (
        <Choices items={["Hiện có", "Đã lưu trữ"]} value={+archived} set={(v) => setArchived(!!v)} />
      )}

      <Grid
        rows={rows.filter((r) => !!r.archived === archived)}
        search={(r) => [r.name, r.code, r.description, r.model].join(" ")}
        filters={catalog ? { category: ["Danh mục", categories] } : {}}
        heads={
          catalog
            ? "Thành phần|Mã|Danh mục|Công suất|Xử lý|Phiên bản|Trạng thái"
            : scenario
              ? "Kịch bản|Lưu lượng|Thời lượng|Khởi động"
              : ai
                ? "Nhà cung cấp|Mô hình|API Key|Trạng thái"
                : "Mẫu|Nội dung"
        }
        cells={(r) =>
          catalog
            ? [
                <div className="row">
                  <span className="ad-dot" style={{ background: r.color }} />
                  {r.name}
                </div>,
                r.code,
                r.category,
                r.cap,
                r.time + " ms",
                "v" + r.version,
                <Flag value={r.enabled ? "Bật" : "Tắt"} />,
              ]
            : scenario
              ? [r.name, r.rate + " req/s", r.duration + " s", r.warm + " s"]
              : ai
                ? [
                    <span>
                      {r.name} {r.id === primary && <Badge>Mặc định</Badge>}
                    </span>,
                    r.model,
                    r.configured ? "••••••••" : "Chưa đặt",
                    <Flag value={r.enabled ? "Bật" : "Tắt"} />,
                  ]
                : [r.name, r.body.slice(0, 65)]
        }
        open={can(page, 2) ? (r) => open("Chi tiết", r) : null}
      />

      {mode === "Chi tiết" ? (
        <Modal title={item.name} close={close}>
          <Detail rows={details(schema, item)} />
          {catalog && (
            <details>
              <summary>Lịch sử phiên bản · v{item.version}</summary>
              {system.versions
                .filter((h) => h.id === item.id)
                .map((h) => (
                  <details key={h.version}>
                    <summary>
                      v{h.version} · {date(h.time)} · {h.actor}
                    </summary>
                    <Detail rows={details(schema, h.after)} />
                    {can(page, 3) && h.after && h.version !== item.version && (
                      <button onClick={() => setRollbackTarget(h)}>
                        Khôi phục về v{h.version}
                      </button>
                    )}
                  </details>
                ))}
            </details>
          )}
          {ai && (
            <>
              <p>
                API Key: {item.configured ? "••••••••" : "Chưa đặt"} · Chỉ mô phỏng, không lưu khóa.
              </p>
              <div className="row">
                <button onClick={() => test(false)}>Thử kết nối</button>
                <button onClick={() => test(true)}>Thử mô hình</button>
                <button
                  disabled={isDefault || !item.enabled || !can(page, 7)}
                  onClick={() => setMode("Đặt mặc định")}
                >
                  Đặt mặc định
                </button>
              </div>
              <p role="status">{result}</p>
              {isDefault && (
                <small>
                  Đổi nhà cung cấp mặc định trước khi xóa hoặc tắt. Có thể tắt toàn bộ AI trong Cài
                  đặt.
                </small>
              )}
            </>
          )}
          <div className="row flex-wrap">
            {!archived && (
              <>
                <button disabled={!can(page, 3)} className="primary" onClick={() => setMode("Sửa")}>
                  Chỉnh sửa
                </button>
                {!ai && (
                  <button
                    disabled={!can(page, 1)}
                    onClick={() =>
                      open("Nhân bản", {
                        ...item,
                        id: "",
                        name: item.name + " (bản sao)",
                        ...(catalog ? { code: item.code + "_COPY" } : {}),
                      })
                    }
                  >
                    Nhân bản
                  </button>
                )}
                {(catalog || ai) && (
                  <button
                    disabled={isDefault || !can(page, 3)}
                    onClick={() => setMode(item.enabled ? "Tắt" : "Bật")}
                  >
                    {item.enabled ? "Tắt" : "Bật"}
                  </button>
                )}
              </>
            )}
            <button
              disabled={isDefault || !can(page, 4)}
              className="red"
              onClick={() =>
                setMode(archived ? "Khôi phục" : catalog || scenario ? "Lưu trữ" : "Xóa")
              }
            >
              {archived ? "Khôi phục" : catalog || scenario ? "Xóa / Lưu trữ" : "Xóa"}
            </button>
          </div>
          {rollbackTarget && (
            <Confirm
              title={`Khôi phục về v${rollbackTarget.version}`}
              close={() => setRollbackTarget(null)}
              ok={() => {
                save({ ...rollbackTarget.after, id: item.id }, "Hoàn tác");
                setRollbackTarget(null);
              }}
            >
              Ghi đè thông số hiện tại của “{item.name}” bằng phiên bản v{rollbackTarget.version}?
            </Confirm>
          )}
        </Modal>
      ) : ["Tạo", "Sửa", "Nhân bản"].includes(mode) ? (
        <EditorForm
          title={mode + " " + title}
          initial={item}
          schema={schema}
          locked={mode === "Sửa" && isBuiltIn ? ["icon", "category"] : []}
          close={close}
          validate={validate}
          save={(v) => {
            save(v, mode);
            setArchived(false);
          }}
        >
          {() =>
            ai ? (
              <small>Chỉ dùng khóa giả. Không lưu hoặc gửi khóa đến dịch vụ thật.</small>
            ) : mode === "Sửa" && isBuiltIn ? (
              <small>
                Biểu tượng và danh mục của thành phần chuẩn được khóa để giữ tương thích trình thiết
                kế và kiểm tra kiến trúc.
              </small>
            ) : null
          }
        </EditorForm>
      ) : (
        mode && (
          <Confirm title={mode} close={close} ok={execute}>
            {item.name || "Ghi đè 10 thành phần chuẩn bằng cấu hình gốc?"}
            {catalog && mode === "Lưu trữ" && (
              <p>
                {used ? "Đang được sử dụng trong sơ đồ/dự án/bài nộp. " : ""}Chỉ ẩn khỏi thư viện
                mới, không xóa nút trong thiết kế đã lưu.
              </p>
            )}
          </Confirm>
        )
      )}
    </>
  );
}
