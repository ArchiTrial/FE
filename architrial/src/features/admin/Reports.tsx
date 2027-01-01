import { useState } from "react";
import { Plus } from "lucide-react";
import { Modal, Metrics } from "@/components/ui";
import { now, uid, severity, stages } from "@/lib/model";
import {
  Choices,
  Detail,
  EditorForm,
  Confirm,
  Grid,
  Flag,
  date,
} from "@/components/DataGrid";

export const isOpen = (r) => !r.archived && stages.indexOf(r.status) < 3;

export default function Reports(ctx) {
  const { system, account, accounts, filter, commit, can } = ctx;
  const [mode, setMode] = useState("");
  const [id, setId] = useState("");
  const [tab, setTab] = useState(filter.open ? 1 : 0);
  const [comment, setComment] = useState("");

  const item = system.reports.find((r) => r.id === id);
  const rows = system.reports.filter((r) =>
    tab === 2 ? r.archived : tab === 1 ? isOpen(r) : !r.archived,
  );
  const assignees = [
    ...new Set([
      "Chưa phân công",
      ...accounts.filter((a) => a.role === 2 && a.active).map((a) => a.name),
      ...(item?.assignee ? [item.assignee] : []),
    ]),
  ];
  const schema = [
    ["title", "Tiêu đề"],
    ["reporter", "Người báo cáo"],
    ["assignee", "Phụ trách", assignees],
    ["severity", "Mức độ", severity],
    ["status", "Trạng thái", stages],
    ["description", "Mô tả", "area"],
    ["evidence", "Minh chứng (tên tệp mô phỏng)", "text", 0, 0, true],
    ["resolution", "Cách khắc phục", "area", 0, 0, true],
  ];

  const close = () => {
    setMode("");
    setComment("");
  };

  function save(v, action, note = "") {
    const time = now();
    const entry = {
      ...v,
      id: v.id || uid("INC"),
      created: v.created || time,
      updated: time,
      timeline: [{ actor: account.name, time, action, note }, ...(v.timeline || [])],
    };
    commit(
      { reports: [entry, ...system.reports.filter((r) => r.id !== entry.id)] },
      action,
      entry.id,
      entry.severity + " · " + entry.status,
    );
    if (action === "Bình luận") setComment("");
    else {
      if (!item || item.archived) setTab(0);
      close();
    }
  }

  return (
    <>
      <Metrics
        items={stages.map((s) => [
          s,
          system.reports.filter((r) => !r.archived && r.status === s).length,
        ])}
      />
      <div className="row justify-between">
        <Choices items={["Tất cả", "Đang mở", "Lưu trữ"]} value={tab} set={setTab} />
        <button
          className="primary"
          disabled={!can("reports", 1)}
          onClick={() => {
            setId("");
            setMode("Tạo sự cố");
          }}
        >
          <Plus />
          Tạo sự cố
        </button>
      </div>
      <Grid
        key={tab}
        heads="Mã|Tiêu đề|Mức độ|Trạng thái|Phụ trách|Cập nhật"
        search={(r) => [r.title, r.id, r.reporter, r.assignee, r.description].join(" ")}
        filters={{ severity: ["Mức độ", severity], status: ["Trạng thái", stages] }}
        initial={filter}
        sort={{ updated: "Cập nhật", created: "Ngày tạo", title: "Tiêu đề", priority: "Mức độ" }}
        rows={rows.map((r) => ({ ...r, priority: severity.indexOf(r.severity) }))}
        cells={(r) => [
          r.id,
          r.title,
          <Flag value={r.severity} />,
          <Flag value={r.status} />,
          r.assignee,
          date(r.updated),
        ]}
        open={
          can("reports", 2)
            ? (r) => {
                setId(r.id);
                setMode("Chi tiết");
              }
            : null
        }
      />

      {mode === "Chi tiết" ? (
        <Modal title={item.id + " · " + item.title} close={close}>
          <Detail
            rows={[
              ...schema.slice(1).map(([k, l]) => [l, item[k as string]]),
              ["Ngày tạo", date(item.created)],
              ["Cập nhật", date(item.updated)],
            ]}
          />
          <h3>Tiến trình & bình luận</h3>
          {item.timeline.map((t, i) => (
            <div key={t.time + "-" + i}>
              <strong>
                {t.actor} · {t.action}
              </strong>
              <small>{date(t.time)}</small>
              <p>{t.note}</p>
            </div>
          ))}
          <small>
            {date(item.created)} · {item.reporter} tạo sự cố
          </small>
          {!item.archived && can("reports", 3) && (
            <>
              <div className="row">
                <input
                  placeholder="Thêm bình luận…"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
                <button
                  disabled={!comment.trim()}
                  onClick={() => save(item, "Bình luận", comment.trim())}
                >
                  Gửi
                </button>
              </div>
              <div className="row flex-wrap">
                <button className="primary" onClick={() => setMode("Chỉnh sửa")}>
                  Chỉnh sửa
                </button>
                {can("reports", 7) &&
                  (isOpen(item) ? (
                    <button onClick={() => setMode("Giải quyết")}>Giải quyết</button>
                  ) : (
                    <>
                      {item.status !== stages[4] && (
                        <button onClick={() => setMode("Đóng sự cố")}>Đóng sự cố</button>
                      )}
                      <button onClick={() => setMode("Mở lại")}>Mở lại</button>
                    </>
                  ))}
              </div>
            </>
          )}
          <button
            disabled={!can("reports", 4)}
            onClick={() => setMode(item.archived ? "Khôi phục" : "Lưu trữ")}
          >
            {item.archived ? "Khôi phục" : "Xóa / Lưu trữ"}
          </button>
        </Modal>
      ) : ["Tạo sự cố", "Chỉnh sửa", "Giải quyết"].includes(mode) ? (
        <EditorForm
          title={mode}
          schema={schema}
          initial={
            item
              ? { ...item, status: mode === "Giải quyết" ? stages[3] : item.status }
              : {
                  reporter: account.name,
                  assignee: assignees[0],
                  severity: severity[2],
                  status: stages[0],
                }
          }
          locked={mode === "Giải quyết" || !can("reports", 7) ? ["status"] : []}
          validate={(v) =>
            stages.indexOf(v.status) > 2 && !v.resolution?.trim()
              ? "Cần ghi rõ cách khắc phục."
              : ""
          }
          save={(v) =>
            save(
              v,
              mode,
              [v.status, v.severity, v.assignee, v.resolution].filter(Boolean).join(" · "),
            )
          }
          close={close}
        >
          {(v, set) => (
            <div className="row flex-wrap">
              <label>
                Đính kèm minh chứng (tối đa {ctx.system.settings.file || 10} MB · chỉ lưu tên tệp)
                <input
                  type="file"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (f.size > (ctx.system.settings.file || 10) * 1048576) {
                      ctx.notify?.(`Tệp vượt quá giới hạn ${ctx.system.settings.file || 10} MB`);
                      e.target.value = "";
                      return;
                    }
                    set({ ...v, evidence: f.name });
                    e.target.value = "";
                  }}
                />
              </label>
              {v.evidence && (
                <button type="button" onClick={() => set({ ...v, evidence: "" })}>
                  Gỡ {v.evidence}
                </button>
              )}
            </div>
          )}
        </EditorForm>
      ) : (
        mode && (
          <Confirm
            title={mode}
            close={close}
            ok={() =>
              save(
                {
                  ...item,
                  ...(["Đóng sự cố", "Mở lại"].includes(mode)
                    ? { status: mode === "Mở lại" ? stages[0] : stages[4] }
                    : { archived: !item.archived }),
                },
                mode,
              )
            }
          >
            {item.title} · {item.id}
          </Confirm>
        )
      )}
    </>
  );
}
