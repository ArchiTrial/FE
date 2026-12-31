import { useState } from "react";
import { Sparkles, LockKeyhole } from "lucide-react";
import { Badge, Field, Modal, Table } from "@/components/ui";
import { initial } from "@/features/editor/Editor";
import { names } from "@/lib/model";
import SubmissionFlow, { statusOf, policyOf } from "./SubmissionFlow";
import { rubricFor, fitGrade, defaultItems } from "./Rubrics";
import { Diagram, total } from "./records";
import { runs } from "./Analytics";
export const criteria = ["Kiến trúc", "Hiệu suất", "Phân tích"],
  weights = [40, 35, 25],
  desc = [
    "Đúng cấu trúc ba tầng, kết nối hợp lệ",
    "P95 ≤ 300 ms, hoàn tất ≥ 95%",
    "Giải thích nút thắt và hướng cải tiến",
  ];
export const sample = {
  task: "Mô phỏng kiến trúc thương mại điện tử",
  design: "Three-Tier Architecture v2",
  run: runs[0],
  reason:
    "Nhóm dùng Cache cho truy vấn danh mục và ba bản sao Application Server để phân phối tải.",
  suggest: "Tối ưu chỉ mục sản phẩm để giảm hàng đợi tại Database.",
  miss: "",
};
function Summary({ s, name = "" }) {
  return (
    <div className="box">
      <h3>{name || (s.group ? "Nhóm " + s.group : "Bản nộp")} · {s.task}</h3>
      <strong>
        {s.design} · {s.run}
      </strong>
      {s.id && <p>Mã bài nộp: {s.id}</p>}
      <Diagram graph={s.graph} />
      {!s.metrics && <p>
        {s.run === runs[0]
          ? "P95 246 ms · Hoàn tất 98,3% · Đạt mục tiêu"
          : "P95 325 ms · Hoàn tất 90,8% · Chưa đạt mục tiêu"}
      </p>}
      <hr />
      <h3>Giải thích của nhóm</h3>
      {s.reason}
      {s.miss && <p>Nguyên nhân: {s.miss}</p>}
      <p>Cải tiến: {s.suggest}</p>
      {s.metrics && <p>{s.metrics.id}: P95 {s.metrics.p95} ms, thông lượng {s.metrics.tput} req/s, hoàn tất {s.metrics.completion}%, nút thắt {s.metrics.bottleneck}</p>}
      {s.by && <p>Người nộp: {s.by}</p>}
    </div>
  );
}
export default function Review({ page, data, role, update, notify, go, aiEnabled,trackAI, account }) {
  const rubric = rubricFor(data, (data.snapshots.at(-1) || sample).task),
    criteria = rubric.items.map((c) => c.name),
    weights = rubric.items.map((c) => c.weight),
    desc = rubric.items.map((c) => c.desc);
  const [step, S] = useState(data.snapshots.length ? 3 : 0),
    [form, F] = useState({ ...sample, task: data.task, reason: "", suggest: "", ...(data.versions.includes(sample.design) ? {} : { design: data.versions.at(-1), run: "" }) }),
    [dialog, M] = useState(""),
    [grade, G] = useState(
      fitGrade(data.draft || { scores: [36, 32, 22], comments: [], feedback: "" }, rubric.items),
    ),
    [ai, A] = useState(
      "Vì sao nhóm chọn ba bản sao? Hãy bổ sung số liệu về độ trễ khi Cache không có dữ liệu.",
    ),
    [approved, H] = useState(false);
  const logAi = (decision) => update({ aiLog: [{ at: new Date().toISOString(), attempt: data.snapshots.length, decision, text: ai }, ...(data.aiLog || [])] });
  const policy = policyOf(data);
  const [agree, setAgree] = useState(false);
  const brief = data.meta?.[data.task] || {}, vi = data.versions.indexOf(form.design);
  const graph = data["v" + (vi + 1)] || initial;
  const kinds = graph.nodes.map((n) => names[n.k]);
  const list = (t) => String(t || "").split(/[,;·\n]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  const missing = names.filter((n) => list(brief.required).includes(n.toLowerCase()) && !kinds.includes(n));
  const banned = names.filter((n) => list(brief.restricted).includes(n.toLowerCase()) && kinds.includes(n));
  const sim = (data.simRuns || []).find((r) => r.design === form.design && !r.cancelled && !r.error), runId = sim?.id || form.run;
  const checks: [string, boolean][] = [["Có phiên bản thiết kế", vi >= 0], ["Có kết quả mô phỏng", !!runId], ["Có giải thích", !!form.reason?.trim()], ["Có phân tích nút thắt", !!form.miss?.trim()], ["Có đề xuất cải tiến", !!form.suggest?.trim()], [missing.length ? "Thiếu thành phần: " + missing.join(", ") : "Đủ thành phần bắt buộc", !missing.length], [banned.length ? "Dùng thành phần bị cấm: " + banned.join(", ") : "Không dùng thành phần bị cấm", !banned.length]];
  const last = data.snapshots.at(-1),
    score = (g) => g.scores.reduce((a, b) => a + b, 0),
    patch = (p) => G({ ...grade, ...p }),
    summary = (g) => (
      <div className="box">
        <h2>Tổng điểm · {score(g)}/100</h2>
        {(g.items || defaultItems()).map((c, i) => (
          <p key={i}>
            {c.name} · {g.scores[i]}/{c.weight} — {g.comments[i]}
          </p>
        ))}
        {g.feedback}
        {[["strengths", "Điểm mạnh"], ["weaknesses", "Điểm yếu"], ["suggestions", "Đề xuất"]].map(([k, t]) => g[k] && <p key={k}><strong>{t}:</strong> {g[k]}</p>)}
      </div>
    );
  if (page === "submit" && !role)
    return (
      <>
        <h1>{step === 3 ? "Bài đã nộp" : "Nộp bài nhóm"}</h1>
        <SubmissionFlow data={data} role={role} update={update} notify={notify} />
        {step === 3 ? (
          <>
            <Badge>
              <LockKeyhole size={14} />
              Bản nộp đã khóa · Lần {data.snapshots.length}
            </Badge>
            <Summary s={last} name={data.unitName} />
            <button onClick={() => S(0)}>Nộp lại bằng bản mới</button>
            {data.snapshots.slice(0, -1).map((s, i) => (
              <details key={i}>
                <summary>Lần nộp {i + 1}{s.grade ? " · " + total({ published: s.grade }) + "/100" : ""}</summary>
                <Summary s={s} />
              </details>
            ))}
          </>
        ) : (
          <>
            <ol className="steps" aria-label="Tiến trình nộp bài">
              {["Thiết kế và kết quả", "Giải thích và cải tiến", "Kiểm tra trước khi nộp"].map(
                (t, j) => (
                  <li
                    key={t}
                    aria-current={step === j ? "step" : undefined}
                    className={j <= step ? "brand" : "muted"}
                  >
                    <b>{j + 1}</b>
                    {t}
                  </li>
                ),
              )}
            </ol>
            {step === 0 ? (
              <div className="box">
                <Field
                  label="Phiên bản đã lưu"
                  options={data.versions}
                  value={form.design}
                  onChange={(e) =>
                    F({
                      ...form,
                      design: e.target.value,
                      run: e.target.value === sample.design ? runs[0] : e.target.value === "Three-Tier Architecture v1" ? runs[1] : "",
                      miss: "",
                    })
                  }
                />
                {runId ? (
                  <Field label="Kết quả liên kết" options={[runId]} />
                ) : (
                  <p className="amber">
                    Chưa có kết quả cho phiên bản này. Bản mẫu chỉ có kết quả v1 và v2.
                  </p>
                )}
              </div>
            ) : step === 1 ? (
              <div className="box">
                {[
                  ["reason", "Giải thích lựa chọn kiến trúc"],
                  ["miss", "Phân tích nút thắt cổ chai"],
                  ["suggest", "Đề xuất cải tiến"],
                ].map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <textarea
                      rows={4}
                      value={form[key]}
                      onChange={(e) => F({ ...form, [key]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
            ) : (
              <>
                <Summary s={{ ...form, run: runId, metrics: sim, graph }} />
                <div className="box">
                  <h3>Checklist trước khi nộp</h3>
                  {checks.map(([t, ok]) => <p key={t} className={ok ? "green" : "amber"}>{ok ? "✓" : "✗"} {t}</p>)}
                  <label className="row"><input type="checkbox" checked={agree} onChange={() => setAgree(!agree)} /> Tôi xác nhận đã đáp ứng các yêu cầu bài tập</label>
                </div>
              </>
            )}
            <p>Đã nộp {policy.used}/{policy.max} lần{policy.late ? " · Đã quá hạn, bài nộp sẽ được đánh dấu muộn" : ""}</p>
            {policy.block && <p className="amber">{policy.block}</p>}
            <div className="row justify-end">
              <button onClick={() => (step ? S(step - 1) : last ? S(3) : go("group"))}>
                Quay lại
              </button>
              <button
                className="primary"
                disabled={
                  !!policy.block ||
                  !runId ||
                  (step === 1 &&
                    (!form.reason.trim() ||
                      !form.suggest.trim() ||
                      !form.miss.trim())) ||
                  (step === 2 && (!agree || checks.some((c) => !c[1])))
                }
                onClick={() => {
                  if (step === 2) {
                    if (policyOf(data).block) return;
                    update({
                      snapshots: [...data.snapshots.map((s, i) => (i === data.snapshots.length - 1 && data.published ? { ...s, grade: data.published } : s)), { ...form, id: "SUB-" + Date.now().toString(36).toUpperCase(), graph: structuredClone(graph), run: runId, metrics: sim, at: new Date().toISOString(), late: policy.late }],
                      published: null,
                      review: null,
                      appeal: null,
                      draft: null,
                      private: null,
                    });
                    notify("Đã khóa bản nộp");
                  }
                  S(step + 1);
                }}
              >
                {step === 2 ? "Xác nhận nộp bài" : "Tiếp tục"}
              </button>
            </div>
          </>
        )}
      </>
    );
  if (!role)
    return (
      <>
        <h1>Điểm và phản hồi{data.myGroup ? " · " + data.myGroup : ""}</h1>
        <SubmissionFlow data={data} role={role} update={update} notify={notify} />
        {data.published ? summary(data.published) : <p>Giảng viên chưa công bố điểm.</p>}
        {data.private && <div className="box">Phản hồi riêng · {data.private}</div>}
      </>
    );
  if (page === "submit")
    return (
      <>
        <h1>Bài nộp của lớp</h1>
        <Table
          heads="Nhóm|Thiết kế|Trạng thái"
          rows={[
            [
              "A01",
              (last || sample).design,
              <Badge tone={data.published ? "green" : "amber"}>
                {statusOf(data)}
              </Badge>,
            ],
          ]}
          open={() => go("grade")}
        />
      </>
    );
  return (
    <>
      <div className="row">
        <h1>{page === "assistant" ? "Trợ lý phản hồi AI" : "Đánh giá bài nộp"}</h1>
        <Badge tone="brand">Giảng viên</Badge>
      </div>
      <SubmissionFlow data={data} role={role} update={update} notify={notify} />
      <div className="pair">
        <Summary s={last || sample} name={data.unitName} />
        {!aiEnabled?<div className="box"><p>Gợi ý AI đang tắt.</p></div>:<div className="box" style={{ background: "var(--tint)" }}>
          <h3 className="row brand">
            <Sparkles />
            Gợi ý AI · Minh họa
          </h3>
          <p>
            Tham chiếu: {(last || sample).run} · Tiêu chí hiệu suất. Không tự động công bố hay chấm
            điểm.
          </p>
          {data.aiLog?.length > 0 && <details><summary>Lịch sử gợi ý AI, dữ liệu demo ({data.aiLog.length})</summary>{data.aiLog.map((x, k) => <p key={k}>{new Date(x.at).toLocaleString("vi-VN")}, lần nộp {x.attempt}, {x.decision}: {x.text}</p>)}</details>}
            {ai ? (
            <>
              <textarea
                aria-label="Chỉnh sửa gợi ý"
                rows={4}
                value={ai}
                onChange={(e) => A(e.target.value)}
              />
              <div className="row flex-wrap">
                <button onClick={() => { logAi("Từ chối"); A(""); }}>Từ chối</button>
                <button
                  disabled={approved}
                  onClick={() => {
                    patch({ feedback: (grade.feedback + " " + ai).trim() });
                    logAi("Duyệt vào nháp");
                    H(true);
                  }}
                >
                  {approved ? "Đã thêm vào nháp" : "Duyệt vào nháp"}
                </button>
              </div>
            </>
          ) : (
            <p>Đã từ chối gợi ý.</p>
          )}
          <button
            onClick={() => {
              trackAI();H(false);
              A(
                ai.startsWith("Nếu")
                  ? "Vì sao nhóm chọn ba bản sao? Hãy so sánh với hai bản sao."
                  : "Nếu lưu lượng tăng gấp đôi thì sao? Hãy kiểm tra giới hạn tài nguyên tại Database.",
              );
            }}
          >
            Tạo lại gợi ý
          </button>
        </div>}
      </div>
      {data.snapshots.slice(0, -1).map((s, i) => (
        <details key={i}>
          <summary>Lần nộp {i + 1}{s.grade ? " · " + total({ published: s.grade }) + "/100" : ""}</summary>
          <Summary s={s} name={data.unitName} />
          {s.grade && summary(s.grade)}
        </details>
      ))}
      {page === "assistant" ? (
        <>
          <label>
            Phản hồi nháp
            <textarea
              value={grade.feedback}
              onChange={(e) => patch({ feedback: e.target.value })}
            />
          </label>
          <button
            className="primary"
            onClick={() => {
              update({ draft: grade });
              go("grade");
            }}
          >
            Lưu nháp và tiếp tục chấm điểm
          </button>
        </>
      ) : (
        <>
          <h2>Tiêu chí chấm điểm</h2>
          {criteria.map((c, i) => (
            <div key={c} className="box">
              <div className="row justify-between">
                <div>
                  <h3>
                    {c} · {weights[i]}%
                  </h3>
                  <p>{desc[i]}</p>
                </div>
                <div className="w-32">
                  <Field
                    label={"Điểm / " + weights[i]}
                    type="number"
                    value={grade.scores[i]}
                    onChange={(e) =>
                      patch({
                        scores: grade.scores.map((v, j) =>
                          j === i ? Math.min(weights[i], Math.max(0, +e.target.value)) : v,
                        ),
                      })
                    }
                  />
                </div>
              </div>
              <Field
                label="Nhận xét"
                value={grade.comments[i]}
                onChange={(e) =>
                  patch({ comments: grade.comments.map((v, j) => (j === i ? e.target.value : v)) })
                }
              />
            </div>
          ))}
          <label>
            Phản hồi
            <textarea
              value={grade.feedback}
              onChange={(e) => patch({ feedback: e.target.value })}
            />
          </label>
          {[["strengths", "Điểm mạnh"], ["weaknesses", "Điểm yếu"], ["suggestions", "Đề xuất"]].map(([k, t]) => (
            <label key={k}>{t}<textarea value={grade[k] || ""} onChange={(e) => patch({ [k]: e.target.value })} /></label>
          ))}
          {summary(grade)}
          <div className="row flex-wrap">
            {["Lưu nháp", "Chia sẻ phản hồi riêng", "Công bố điểm"].map((t, i) => (
              <button
                className={i === 2 ? "primary" : ""}
                key={t}
                disabled={i === 1 && !grade.feedback.trim()}
                onClick={() => M(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <h3>Lịch sử đánh giá</h3>
          <Table heads="Lần|Hành động|Điểm|Người thực hiện|Thời gian|Từng tiêu chí" rows={data.history.map((r) => [...r, "—", "—", "—"].slice(0, 6))} />
          {dialog && (
            <Modal title={dialog} close={() => M("")}>
              <p>
                {dialog === "Công bố điểm"
                  ? `Chia sẻ ${score(grade)}/100 và nhận xét với ${data.unitName}?`
                  : dialog === "Lưu nháp"
                    ? "Chỉ giảng viên xem được bản nháp."
                    : `Chỉ gửi phản hồi cho ${data.unitName}, không công bố điểm.`}
              </p>
              <button
                className="primary"
                onClick={() => {
                  update({
                    draft: grade,
                    ...(dialog === "Lưu nháp" ? { review: { status: "Đã chấm" } } : dialog === "Công bố điểm" ? { review: null } : {}),
                    ...(dialog === "Công bố điểm"
                      ? { published: grade }
                      : dialog === "Lưu nháp"
                        ? {}
                        : { private: grade.feedback }),
                    history: [
                      ...data.history,
                      [data.history.length + 1, dialog, score(grade) + "/100", account.name, new Date().toLocaleString("vi-VN"), grade.scores.join(" / ")],
                    ],
                  });
                  notify("Đã xác nhận: " + dialog);
                  M("");
                }}
              >
                Xác nhận
              </button>
            </Modal>
          )}
        </>
      )}
    </>
  );
}
