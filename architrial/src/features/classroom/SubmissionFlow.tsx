import { useState } from "react";
import { Badge, Modal } from "@/components/ui";

const REVISE = "Cần chỉnh sửa", WAIT = "Đang chờ";

export function policyOf(data) {
  const m = data.meta?.[data.task] || {};
  const max = Number(m.attempts || 3);
  const used = data.snapshots.filter((s) => s.task === data.task).length;
  const late = new Date(m.due || "2026-06-24T23:59").getTime() + (Number(m.grace) || 0) * 3600000 < Date.now();
  const block = ["Đã đóng", "Lưu trữ"].includes(m.status)
    ? "Bài tập đã đóng, không thể nộp."
    : m.start && new Date(m.start) > new Date()
      ? "Chưa đến thời gian bắt đầu."
      : m.groups?.length && !m.groups.includes(data.myGroup)
      ? "Bài tập không giao cho nhóm của bạn."
      : m.resubmit === false && used && data.review?.status !== "Cần chỉnh sửa"
      ? "Bài tập không cho nộp lại."
      : used >= max
      ? `Đã dùng hết ${max} lần nộp.`
      : late && m.late === "Không cho phép"
        ? "Đã quá hạn nộp và bài tập không nhận nộp muộn."
        : "";
  return { max, used, late, block };
}

export function statusOf(d) {
  if (d.published) return "Đã công bố điểm";
  if (d.review?.status) return d.review.status;
  return d.snapshots.length > 1 ? "Đã nộp lại" : d.snapshots.length ? "Đã nộp" : "Chưa nộp";
}

export default function SubmissionFlow({ data, role, update, notify }) {
  const [mode, setMode] = useState(""),
    [text, setText] = useState("");
  const status = statusOf(data);
  const open = (next) => { setText(""); setMode(next); };
  const history = (action) => [...data.history, [data.history.length + 1, action, "—"]];

  function confirm() {
    const note = text.trim();
    if (mode === "revise") update({ review: { status: REVISE, note }, published: null, history: history("Yêu cầu chỉnh sửa: " + note) });
    if (mode === "appeal") update({ appeal: { reason: note, status: WAIT } });
    if (mode === "reply") update({ appeal: { ...data.appeal, reply: note, status: "Đã trả lời" }, history: history("Trả lời phúc khảo") });
    setMode("");
    notify("Đã gửi");
  }

  return (
    <div className="stack">
      <div className="row flex-wrap">
        <Badge tone={status === REVISE ? "amber" : "brand"}>{status}</Badge>
        {role === 1 && data.snapshots.length > 0 && (
          <>
            {["Đã nộp", "Đã nộp lại"].includes(status) && <button onClick={() => update({ review: { status: "Đang chấm" } })}>Bắt đầu chấm</button>}
            {status !== REVISE && <button onClick={() => open("revise")}>Yêu cầu chỉnh sửa</button>}
            {data.published && (
              <button onClick={() => { update({ published: null, review: { status: "Đã chấm" }, history: history("Thu hồi điểm") }); notify("Đã thu hồi điểm"); }}>
                Thu hồi điểm
              </button>
            )}
          </>
        )}
        {role === 0 && data.published && data.appeal?.status !== WAIT && <button onClick={() => open("appeal")}>Yêu cầu phúc khảo</button>}
        {role === 1 && data.appeal?.status === WAIT && <button className="primary" onClick={() => open("reply")}>Trả lời phúc khảo</button>}
      </div>
      {status === REVISE && <div className="notice amber">Yêu cầu của giảng viên: {data.review.note}</div>}
      {data.appeal && (
        <div className="box">
          <strong>Phúc khảo · {data.appeal.status}</strong>
          <p>Lý do: {data.appeal.reason}</p>
          {data.appeal.reply && <p>Phản hồi: {data.appeal.reply}</p>}
        </div>
      )}
      {mode && (
        <Modal title={{ revise: "Yêu cầu chỉnh sửa", appeal: "Yêu cầu phúc khảo", reply: "Trả lời phúc khảo" }[mode]} close={() => setMode("")}>
          <label>
            Nội dung
            <textarea value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <button className="primary" disabled={!text.trim()} onClick={confirm}>Xác nhận gửi</button>
        </Modal>
      )}
    </div>
  );
}
