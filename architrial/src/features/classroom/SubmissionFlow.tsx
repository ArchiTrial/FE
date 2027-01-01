import { useState } from "react";
import { Modal } from "@/components/ui";
import { Flag } from "@/components/DataGrid";

const REVISE = "Cần chỉnh sửa", WAIT = "Đang chờ";

export function policyOf(data) {
  const m = data.meta?.[data.task] || {};
  const max = Number(m.attempts || 3);
  const used = data.snapshots.filter((s) => s.task === data.task).length;
  const unstartedDays = m.dueMode === "days" && !m.start;
  const hasDue = !unstartedDays && !!m.due;
  const late = hasDue && new Date(m.due).getTime() + (Number(m.grace) || 0) * 3600000 < Date.now();
  const block = ["Đã đóng", "Lưu trữ"].includes(m.status)
    ? "Bài tập đã đóng, không thể nộp."
    : unstartedDays
      ? "Bài tập chưa được giảng viên bấm bắt đầu."
      : m.start && new Date(m.start) > new Date()
        ? "Chưa đến thời gian bắt đầu."
        : m.groups?.length && !m.groups.includes(data.myGroup)
          ? "Bài tập không giao cho nhóm của bạn."
          : m.resubmit === false && used && data.review?.status !== "Cần chỉnh sửa"
            ? "Bài tập không cho nộp lại."
            : used >= max && data.review?.status !== "Cần chỉnh sửa"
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

export default function SubmissionFlow({ data, role, update, notify, account }: any) {
  const [mode, setMode] = useState(""),
    [text, setText] = useState("");
  const status = statusOf(data);
  const actor = account?.name || (role === 1 ? "Giảng viên" : "Sinh viên");
  const stamp = () => new Date().toLocaleString("vi-VN");
  const open = (next) => { setText(""); setMode(next); };
  const logRow = (action, scoreText = "—") => [
    ...data.history,
    [data.history.length + 1, action, scoreText, actor, stamp(), "—"],
  ];
  const revokeVersions = (reason) =>
    (data.gradeVersions || []).map((gv) =>
      gv.status === "PUBLISHED" ? { ...gv, status: "REVOKED", revokedAt: new Date().toISOString(), revokedBy: actor, revokeReason: reason } : gv,
    );

  function confirm() {
    const note = text.trim();
    const prevTotal = data.published ? data.published.scores.reduce((a, b) => a + b, 0) : null;
    if (mode === "revise") {
      update({
        review: { status: REVISE, note },
        published: null,
        ...(prevTotal !== null ? { gradeVersions: revokeVersions("Yêu cầu chỉnh sửa: " + note) } : {}),
        history: logRow("Yêu cầu chỉnh sửa: " + note, prevTotal !== null ? `${prevTotal}/100 (thu hồi)` : "—"),
      });
    }
    if (mode === "appeal") update({ appeal: { reason: note, status: WAIT } });
    if (mode === "reply") update({ appeal: { ...data.appeal, reply: note, status: "Đã trả lời" }, history: logRow("Trả lời phúc khảo: " + note) });
    setMode("");
    notify("Đã gửi");
  }

  return (
    <div className="stack">
      <div className="row flex-wrap">
        <Flag value={status} />
        {role === 1 && data.snapshots.length > 0 && (
          <>
            {["Đã nộp", "Đã nộp lại"].includes(status) && (
              <button
                onClick={() =>
                  update({
                    review: { status: "Đang chấm" },
                    history: logRow("Bắt đầu chấm"),
                  })
                }
              >
                Bắt đầu chấm
              </button>
            )}
            {status !== REVISE && <button onClick={() => open("revise")}>Yêu cầu chỉnh sửa</button>}
            {data.published && (
              <button
                onClick={() => {
                  const prevTotal = data.published.scores.reduce((a, b) => a + b, 0);
                  update({
                    published: null,
                    review: { status: "Đã chấm" },
                    gradeVersions: revokeVersions("Thu hồi điểm"),
                    history: logRow("Thu hồi điểm", `${prevTotal}/100 (đã lưu lịch sử)`),
                  });
                  notify("Đã thu hồi điểm");
                }}
              >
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
